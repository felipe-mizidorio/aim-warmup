// Imported crosshair: detects the game from the code and computes the drawing in pixels.
import { parseValorant } from './valorant.js';
import { parseCs2 } from './cs2.js';

export { parseValorant, parseCs2 };

/** Detects the game from the code format and returns the common crosshair model. */
export function parseCrosshairCode(code) {
  const clean = String(code ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
  if (/^CS/.test(clean)) return parseCs2(clean);
  if (/^\d+(;|$)/.test(clean)) return parseValorant(clean);
  throw new Error(
    'Não reconheci o código. Cole o código de mira do CS2 (começa com CS) ou do Valorant (começa com 0;).',
  );
}

// Scaled measure in whole pixels; never vanishes if the original value is > 0.
const px = (v, s) => (v > 0 ? Math.max(1, Math.round(v * s)) : Math.round(v * s));

/**
 * Computes the crosshair in device pixels, relative to the screen center.
 * The center pixel is the [0,1) × [0,1) square when the thickness is odd;
 * with an even thickness the center sits on the pixel edge (coordinate 0).
 *
 * Scale = window height / reference height. In CS2 the reference comes from the
 * code; in Valorant it is the resolution the user plays at (fixed pixels).
 *
 * Returns { fills, outlines, shapes, outlineWidth }:
 *  - fills: rectangles { x, y, w, h, alpha } in the crosshair color
 *  - outlines: one outline rectangle per fill (same index), or []
 *  - shapes: round/square CS2 shapes { kind: 'ring'|'square'|'arcs', r, w, alpha }
 *  - outlineWidth: outline thickness in pixels (0 without outline)
 */
export function layout(spec, viewportHeightPx, valorantHeight = 1080) {
  const ref = spec.refHeight ?? valorantHeight;
  const s = viewportHeightPx / (ref > 0 ? ref : 1080);
  const fills = [];
  const shapes = [];

  const box = (size) => {
    const n = px(size, s);
    const a = -Math.floor(n / 2);
    return [a, n];
  };

  if (spec.style === 'cross') {
    for (const line of spec.lines) {
      const t = px(line.thickness, s);
      if (t <= 0) continue;
      const [a] = box(line.thickness);
      const odd = t % 2; // odd thickness: bars start from the center pixel
      const g = Math.round(line.offset * s);
      const len = px(line.length, s),
        vlen = px(line.vLength, s);
      const alpha = spec.alpha * line.alpha;
      if (len > 0) {
        fills.push({ x: odd + g, y: a, w: len, h: t, alpha }); // right
        fills.push({ x: -g - len, y: a, w: len, h: t, alpha }); // left
      }
      if (vlen > 0) {
        fills.push({ x: a, y: odd + g, w: t, h: vlen, alpha }); // down
        if (!spec.tStyle) fills.push({ x: a, y: -g - vlen, w: t, h: vlen, alpha }); // up
      }
    }
  } else if (spec.style !== 'dot') {
    // Round/square CS2 styles: approximation, centered where the bars would be.
    const line = spec.lines[0];
    const kind = { circle: 'ring', square: 'square', quad: 'arcs' }[spec.style];
    shapes.push({
      kind,
      r: Math.max(1, Math.round((line.offset + line.length / 2) * s)),
      w: px(line.thickness, s),
      alpha: spec.alpha,
    });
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
