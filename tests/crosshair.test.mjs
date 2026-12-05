import { parseValorant } from '../js/crosshair/valorant.js';

const a = (c, m) => { if (!c) throw new Error('FALHOU: ' + m); console.log('ok', m); };
const throws = (fn) => { try { fn(); return false; } catch { return true; } };
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

// ---------- Valorant ----------
{
  const s = parseValorant('0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0');
  a(s.game === 'valorant' && s.refHeight === null, 'valorant: jogo e altura de referência');
  a(same(s.color, [0, 255, 255]) && s.alpha === 1, 'valorant: ciano');
  a(s.outline.mode === 'none', 'valorant: sem contorno');
  a(s.lines.length === 1, 'valorant: externas desligadas');
  const l = s.lines[0];
  a(l.length === 4 && l.vLength === 4 && l.offset === 2 && l.alpha === 1 && l.thickness === 2, 'valorant: linha interna');
}
{
  const s = parseValorant('0');
  a(same(s.color, [255, 255, 255]), 'valorant padrão: branco');
  a(s.outline.mode === 'full' && s.outline.thickness === 1 && s.outline.alpha === 0.5, 'valorant padrão: contorno');
  a(!s.dot.enabled && s.dot.size === 2, 'valorant padrão: sem ponto');
  a(s.lines.length === 2, 'valorant padrão: duas linhas');
  a(same(s.lines[0], { thickness: 2, length: 6, vLength: 6, offset: 3, alpha: 0.8 }), 'valorant padrão: internas');
  a(same(s.lines[1], { thickness: 2, length: 2, vLength: 2, offset: 10, alpha: 0.35 }), 'valorant padrão: externas');
}
{
  const s = parseValorant('0;P;c;8;u;FF8000FF;d;1;z;3;a;0.5');
  a(same(s.color, [255, 128, 0]) && s.alpha === 1, 'valorant: cor personalizada');
  a(s.dot.enabled && s.dot.size === 3 && s.dot.alpha === 0.5, 'valorant: ponto central');
  a(same(parseValorant('0;P;c;8;u;00FF00').color, [0, 255, 0]), 'valorant: hex de 6 dígitos');
  a(same(parseValorant('0;P;c;8').color, [255, 255, 255]), 'valorant: c;8 sem u usa branco');
}
{
  const s = parseValorant('0;s;1;P;c;1;0b;0;1b;0;d;1;A;c;7;0l;9;S;c;0');
  a(same(s.color, [0, 255, 0]) && s.lines.length === 0 && s.dot.enabled, 'valorant: seções A e S ignoradas');
  const v = parseValorant('0;P;0g;1;0l;4;0v;9');
  a(v.lines[0].length === 4 && v.lines[0].vLength === 9, 'valorant: comprimento vertical separado');
  a(parseValorant('  "0;P;h;0"\n').outline.mode === 'none', 'valorant: aceita espaços e aspas');
}
a(throws(() => parseValorant('oi tudo bem')), 'valorant: lixo dá erro');
a(throws(() => parseValorant('0;P;c;5;0l')), 'valorant: chave sem valor dá erro');
a(throws(() => parseValorant('0;P;0l;abc')), 'valorant: valor não numérico dá erro');

// ---------- CS2 ----------
import { parseCs2 } from '../js/crosshair/cs2.js';
import { encodeCrosshair } from '../vendor/csgo-sharecode/index.js';
{
  const s = parseCs2('CSvbPubOq37zTGqtsPTP5QTrp5CB4xFXiKRLfzJsm49ZRe'); // exemplo da biblioteca
  a(s.game === 'cs2' && s.refHeight === 768 && s.style === 'cross', 'cs2: exemplo decodifica');
  a(same(s.color, [255, 0, 0]) && s.alpha === 1 && s.outline.mode === 'none', 'cs2: cor e contorno');
  a(s.dot.enabled && s.dot.size === 1 && s.lines.length === 1, 'cs2: ponto com a espessura');
  a(same(s.lines[0], { thickness: 1, length: 5, vLength: 5, offset: 0, alpha: 1 }), 'cs2: barras');
}
const cs2Base = {
  format: 'cs2-v1', style: 4, followRecoil: false, centerDotEnabled: false, tStyleEnabled: true, outlineMode: 2,
  red: 0, green: 255, blue: 0, alpha: 128, outlineRed: 10, outlineGreen: 20, outlineBlue: 30, outlineAlpha: 255,
  gap: -2, length: 8, thickness: 2, dynamicSpreadLimit: 64, splitDistance: 3, innerSplitAlpha: 1,
  outerSplitAlpha: 0.5, splitSizeRatio: 0.3, screenHeight: 1080, scopeDotScale: 1, scopeDotUseCrosshairColor: false,
};
{
  const s = parseCs2(encodeCrosshair(cs2Base));
  a(s.tStyle && s.outline.mode === 'half' && s.outline.thickness === 1, 'cs2: T e meio contorno');
  a(same(s.outline.color, [10, 20, 30]) && Math.abs(s.alpha - 128 / 255) < 1e-9, 'cs2: cor do contorno e opacidade');
  a(s.lines[0].offset === -2 && s.refHeight === 1080, 'cs2: gap negativo');
  const style = (n) => parseCs2(encodeCrosshair({ ...cs2Base, style: n })).style;
  a(style(3) === 'circle' && style(1) === 'circle' && style(9) === 'quad' && style(8) === 'square' && style(6) === 'dot', 'cs2: estilos');
}
{
  const legacy = encodeCrosshair({ ...cs2Base, format: 'legacy-v4', gap: 3, outerSplitAlpha: 0.5, innerSplitAlpha: 1 });
  a(legacy.startsWith('CSGO-') && parseCs2(legacy).outline.mode === 'half', 'cs2: código CSGO- da era CS2 (legacy-v4)');
  a(same(parseCs2(legacy).outline.color, [0, 0, 0]), 'cs2: legacy sem cor de contorno usa preto');
}
a(throws(() => parseCs2('CSGO-O4Jsi-V36wY-rTMGK-9w7qF-jQ8WB')), 'cs2: código do CS:GO antigo dá erro');
a(throws(() => parseCs2('CSvbPubOq37zTGqtsPTP5QTrp5CB4xFXiKRLfzJsm49ZRf')), 'cs2: checksum errado dá erro');

// ---------- Detecção e layout ----------
import { parseCrosshairCode, layout } from '../js/crosshair/index.js';
a(parseCrosshairCode(' CSvbPubOq37zTGqtsPTP5QTrp5CB4xFXiKRLfzJsm49ZRe ').game === 'cs2', 'detecta CS2');
a(parseCrosshairCode('0;P;c;1').game === 'valorant', 'detecta Valorant');
a(throws(() => parseCrosshairCode('')) && throws(() => parseCrosshairCode('abc')), 'código vazio ou estranho dá erro');
{
  const spec = parseValorant('0;P;h;0;1b;0;0t;2;0l;6;0o;3;0a;1');
  const at1 = layout(spec, 1080, 1080);
  const right = at1.fills.find((r) => r.x > 0);
  a(right.x === 3 && right.w === 6 && right.h === 2 && right.y === -1, 'layout Valorant 1080 em 1080: escala 1');
  a(at1.fills.length === 4 && at1.outlines.length === 0, 'layout: 4 barras sem contorno');
  const at2 = layout(spec, 2160, 1080).fills.find((r) => r.x > 0);
  a(at2.x === 6 && at2.w === 12 && at2.h === 4, 'layout Valorant: janela 2160 dobra');
  const at05 = layout(spec, 1080, 1440).fills.find((r) => r.x > 0);
  a(at05.w === Math.round(6 * 0.75), 'layout Valorant: resolução 1440 diminui');
  const tiny = layout(parseValorant('0;P;0t;1;0l;1'), 300, 1080).fills.find((r) => r.x > 0);
  a(tiny.w >= 1 && tiny.h >= 1, 'layout: nunca some por arredondamento');
}
{
  const cs = parseCs2(encodeCrosshair({ ...cs2Base, screenHeight: 768, gap: 2, length: 5, thickness: 1, alpha: 255 }));
  const r = layout(cs, 1536, 1080);
  const right = r.fills.find((f) => f.x > 0 && f.h < f.w);
  a(right.w === 10 && right.h === 2, 'layout CS2: screenHeight 768 em 1536 dobra (ignora resolução do Valorant)');
  a(!r.fills.some((f) => f.y < 0 && f.h > f.w), 'layout CS2: estilo T sem barra de cima');
  const ro = r.outlines[r.fills.indexOf(right)];
  a(ro.x === right.x - 2 && ro.y === right.y - 2 && ro.w === right.w + 2 && ro.h === right.h + 2, 'layout: meio contorno só em cima e à esquerda (1 px × escala)');
  const full = layout(parseValorant('0;P;1b;0;t;2'), 1080, 1080);
  const fr = full.fills[0], fo = full.outlines[0];
  a(fo.x === fr.x - 2 && fo.w === fr.w + 4 && fo.h === fr.h + 4, 'layout: contorno completo em volta');
  const ring = layout(parseCs2(encodeCrosshair({ ...cs2Base, style: 3 })), 1080, 1080);
  a(ring.shapes.length === 1 && ring.shapes[0].kind === 'ring', 'layout CS2: círculo vira anel');
}
