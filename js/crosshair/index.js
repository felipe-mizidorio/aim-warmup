// Mira importada: reconhece o jogo pelo código e calcula o desenho em pixels.
import { parseValorant } from './valorant.js';
import { parseCs2 } from './cs2.js';

export { parseValorant, parseCs2 };

/** Reconhece o jogo pelo formato do código e devolve o modelo comum de mira. */
export function parseCrosshairCode(code) {
  const clean = String(code ?? '').trim().replace(/^["']|["']$/g, '').trim();
  if (/^CS/.test(clean)) return parseCs2(clean);
  if (/^\d+(;|$)/.test(clean)) return parseValorant(clean);
  throw new Error('Não reconheci o código. Cole o código de mira do CS2 (começa com CS) ou do Valorant (começa com 0;).');
}

// Medida escalada em pixels inteiros; nunca some se o valor original for > 0.
const px = (v, s) => (v > 0 ? Math.max(1, Math.round(v * s)) : Math.round(v * s));

/**
 * Calcula a mira em pixels do dispositivo, relativa ao centro da tela.
 * O pixel central é o quadrado [0,1) × [0,1) quando a espessura é ímpar;
 * com espessura par o centro fica na borda entre pixels (coordenada 0).
 *
 * Escala = altura da janela / altura de referência. No CS2 a referência vem
 * do código; no Valorant é a resolução que o usuário joga (pixels fixos).
 *
 * Retorna { fills, outlines, shapes, outlineWidth }:
 *  - fills: retângulos { x, y, w, h, alpha } na cor da mira
 *  - outlines: um retângulo de contorno para cada fill (mesmo índice), ou []
 *  - shapes: formas redondas/quadradas do CS2 { kind: 'ring'|'square'|'arcs', r, w, alpha }
 *  - outlineWidth: espessura do contorno em pixels (0 sem contorno)
 */
export function layout(spec, viewportHeightPx, valorantHeight = 1080) {
  const ref = spec.refHeight ?? valorantHeight;
  const s = viewportHeightPx / (ref > 0 ? ref : 1080);
  const fills = [];
  const shapes = [];

  const box = (size) => { const n = px(size, s); const a = -Math.floor(n / 2); return [a, n]; };

  if (spec.style === 'cross') {
    for (const line of spec.lines) {
      const t = px(line.thickness, s);
      if (t <= 0) continue;
      const [a] = box(line.thickness);
      const odd = t % 2; // espessura ímpar: as barras partem do pixel central
      const g = Math.round(line.offset * s);
      const len = px(line.length, s), vlen = px(line.vLength, s);
      const alpha = spec.alpha * line.alpha;
      if (len > 0) {
        fills.push({ x: odd + g, y: a, w: len, h: t, alpha });     // direita
        fills.push({ x: -g - len, y: a, w: len, h: t, alpha });    // esquerda
      }
      if (vlen > 0) {
        fills.push({ x: a, y: odd + g, w: t, h: vlen, alpha });    // baixo
        if (!spec.tStyle) fills.push({ x: a, y: -g - vlen, w: t, h: vlen, alpha }); // cima
      }
    }
  } else if (spec.style !== 'dot') {
    // Estilos redondos/quadrados do CS2: aproximação, centrada onde ficariam as barras.
    const line = spec.lines[0];
    const kind = { circle: 'ring', square: 'square', quad: 'arcs' }[spec.style];
    shapes.push({ kind, r: Math.max(1, Math.round((line.offset + line.length / 2) * s)), w: px(line.thickness, s), alpha: spec.alpha });
  }

  const dotOn = spec.dot.enabled || spec.style === 'dot';
  if (dotOn && spec.dot.size > 0) {
    const [a, n] = box(spec.dot.size);
    fills.push({ x: a, y: a, w: n, h: n, alpha: spec.alpha * spec.dot.alpha });
  }

  let outlines = [];
  if (spec.outline.mode !== 'none' && spec.outline.thickness > 0) {
    const o = px(spec.outline.thickness, s);
    const full = spec.outline.mode === 'full';
    outlines = fills.map((f) => ({ x: f.x - o, y: f.y - o, w: f.w + (full ? 2 * o : o), h: f.h + (full ? 2 * o : o) }));
  }

  return { fills, outlines, shapes, outlineWidth: outlines.length ? px(spec.outline.thickness, s) : 0 };
}
