// Desenha a mira (modelo comum) num canvas 2D, em pixels inteiros do dispositivo.
import { layout } from './index.js';

const layers = new WeakMap(); // canvas auxiliar por canvas de destino

function layerFor(canvas) {
  let c = layers.get(canvas);
  if (!c) { c = document.createElement('canvas'); layers.set(canvas, c); }
  if (c.width !== canvas.width || c.height !== canvas.height) { c.width = canvas.width; c.height = canvas.height; }
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, c.width, c.height);
  return [c, g];
}

function strokeShape(g, shape, cx, cy, width) {
  g.lineWidth = width;
  g.beginPath();
  if (shape.kind === 'ring') {
    g.arc(cx, cy, shape.r, 0, Math.PI * 2);
  } else if (shape.kind === 'square') {
    g.rect(cx - shape.r, cy - shape.r, shape.r * 2, shape.r * 2);
  } else { // 'arcs': quatro arcos nas direções da cruz
    const half = (25 * Math.PI) / 180;
    for (let k = 0; k < 4; k++) {
      const mid = (k * Math.PI) / 2;
      g.moveTo(cx + shape.r * Math.cos(mid - half), cy + shape.r * Math.sin(mid - half));
      g.arc(cx, cy, shape.r, mid - half, mid + half);
    }
  }
  g.stroke();
}

const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

/**
 * Desenha `spec` centrado em (cx, cy), em pixels do dispositivo.
 * viewportHeightPx: altura da janela do jogo em pixels do dispositivo (base da escala).
 * valorantHeight: altura da resolução que o usuário usa no Valorant.
 */
export function drawCrosshair(ctx, spec, cx, cy, viewportHeightPx, valorantHeight) {
  const L = layout(spec, viewportHeightPx, valorantHeight);

  // 1) Contorno: une tudo numa camada, apaga onde vai a mira e pinta com a opacidade do contorno.
  //    Assim o contorno não escurece onde duas partes se encostam.
  if (L.outlineWidth > 0) {
    const [c, g] = layerFor(ctx.canvas);
    g.fillStyle = g.strokeStyle = rgb(spec.outline.color);
    for (const o of L.outlines) g.fillRect(cx + o.x, cy + o.y, o.w, o.h);
    for (const s of L.shapes) strokeShape(g, s, cx, cy, s.w + 2 * L.outlineWidth);
    g.globalCompositeOperation = 'destination-out';
    for (const f of L.fills) g.fillRect(cx + f.x, cy + f.y, f.w, f.h);
    for (const s of L.shapes) strokeShape(g, s, cx, cy, s.w);
    ctx.globalAlpha = spec.outline.alpha;
    ctx.drawImage(c, 0, 0);
  }

  // 2) Mira: uma camada por opacidade, para partes que se sobrepõem não ficarem mais fortes.
  const groups = new Map();
  for (const f of L.fills) { if (!groups.has(f.alpha)) groups.set(f.alpha, []); groups.get(f.alpha).push(f); }
  for (const s of L.shapes) { if (!groups.has(s.alpha)) groups.set(s.alpha, []); groups.get(s.alpha).push(s); }
  for (const [alpha, items] of groups) {
    const [c, g] = layerFor(ctx.canvas);
    g.fillStyle = g.strokeStyle = rgb(spec.color);
    for (const it of items) {
      if (it.kind) strokeShape(g, it, cx, cy, it.w);
      else g.fillRect(cx + it.x, cy + it.y, it.w, it.h);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(c, 0, 0);
  }
  ctx.globalAlpha = 1;
}

/** Mira padrão do jogo (a mesma de antes): cruz verde de 14 × 2 px de tela com contorno escuro. */
export function defaultSpec(cssHeight) {
  return {
    game: 'default',
    refHeight: cssHeight, // 1 px de CSS = 1 unidade
    style: 'cross',
    tStyle: false,
    color: [0, 255, 136],
    alpha: 1,
    outline: { mode: 'full', thickness: 1, alpha: 0.8, color: [0, 0, 0] },
    dot: { enabled: false, size: 0, alpha: 1 },
    lines: [{ thickness: 2, length: 7, vLength: 7, offset: 0, alpha: 1 }],
  };
}
