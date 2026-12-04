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
