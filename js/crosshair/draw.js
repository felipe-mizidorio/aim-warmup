// Draws the crosshair (common model) on a 2D canvas, in whole device pixels.
import { layout } from './index.js';

const layers = new WeakMap(); // helper canvas per target canvas

function layerFor(canvas) {
  let c = layers.get(canvas);
  if (!c) {
    c = document.createElement('canvas');
    layers.set(canvas, c);
  }
  if (c.width !== canvas.width || c.height !== canvas.height) {
    c.width = canvas.width;
    c.height = canvas.height;
  }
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
  } else {
    // 'arcs': four arcs in the directions of the cross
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
 * Draws `spec` centered at (cx, cy), in device pixels.
 * viewportHeightPx: game window height in device pixels (scale reference).
 * valorantHeight: height of the resolution the user plays Valorant at.
 */
export function drawCrosshair(ctx, spec, cx, cy, viewportHeightPx, valorantHeight) {
  const L = layout(spec, viewportHeightPx, valorantHeight);

  // 1) Outline: merge everything into one layer, erase where the crosshair goes and paint
  //    it with the outline opacity, so it does not get darker where two parts touch.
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

  // 2) Crosshair: one layer per opacity, so overlapping parts do not get stronger.
  const groups = new Map();
  for (const f of L.fills) {
    if (!groups.has(f.alpha)) groups.set(f.alpha, []);
    groups.get(f.alpha).push(f);
  }
  for (const s of L.shapes) {
    if (!groups.has(s.alpha)) groups.set(s.alpha, []);
    groups.get(s.alpha).push(s);
  }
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

/** Default crosshair: green 14 × 2 screen px cross with a dark outline. */
export function defaultSpec(cssHeight) {
  return {
    game: 'default',
    refHeight: cssHeight, // 1 CSS px = 1 unit
    style: 'cross',
    tStyle: false,
    color: [0, 255, 136],
    alpha: 1,
    outline: { mode: 'full', thickness: 1, alpha: 0.8, color: [0, 0, 0] },
    dot: { enabled: false, size: 0, alpha: 1 },
    lines: [{ thickness: 2, length: 7, vLength: 7, offset: 0, alpha: 1 }],
  };
}
