import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCrosshairCode, layout } from '../js/crosshair/index.js';
import { parseValorant } from '../js/crosshair/valorant.js';
import { parseCs2 } from '../js/crosshair/cs2.js';
import { encodeCrosshair } from '../vendor/csgo-sharecode/index.js';

// Example code from the csgo-sharecode library.
const CS2_EXAMPLE = 'CSvbPubOq37zTGqtsPTP5QTrp5CB4xFXiKRLfzJsm49ZRe';

const CS2_BASE = {
  format: 'cs2-v1',
  style: 4,
  followRecoil: false,
  centerDotEnabled: false,
  tStyleEnabled: true,
  outlineMode: 2,
  red: 0,
  green: 255,
  blue: 0,
  alpha: 128,
  outlineRed: 10,
  outlineGreen: 20,
  outlineBlue: 30,
  outlineAlpha: 255,
  gap: -2,
  length: 8,
  thickness: 2,
  dynamicSpreadLimit: 64,
  splitDistance: 3,
  innerSplitAlpha: 1,
  outerSplitAlpha: 0.5,
  splitSizeRatio: 0.3,
  screenHeight: 1080,
  scopeDotScale: 1,
  scopeDotUseCrosshairColor: false,
};
const cs2 = (changes = {}) => parseCs2(encodeCrosshair({ ...CS2_BASE, ...changes }));
const rightBar = (l) => l.fills.find((f) => f.x > 0 && f.h <= f.w);

test('parseValorant', async (t) => {
  await t.test('reads color, outline and lines', () => {
    const s = parseValorant('0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0');
    assert.equal(s.game, 'valorant');
    assert.equal(s.refHeight, null);
    assert.deepEqual(s.color, [0, 255, 255]);
    assert.equal(s.alpha, 1);
    assert.equal(s.outline.mode, 'none');
    assert.deepEqual(s.lines, [{ thickness: 2, length: 4, vLength: 4, offset: 2, alpha: 1 }]);
  });
  await t.test('uses the game defaults for missing values', () => {
    const s = parseValorant('0');
    assert.deepEqual(s.color, [255, 255, 255]);
    assert.deepEqual([s.outline.mode, s.outline.thickness, s.outline.alpha], ['full', 1, 0.5]);
    assert.deepEqual([s.dot.enabled, s.dot.size], [false, 2]);
    assert.deepEqual(s.lines, [
      { thickness: 2, length: 6, vLength: 6, offset: 3, alpha: 0.8 },
      { thickness: 2, length: 2, vLength: 2, offset: 10, alpha: 0.35 },
    ]);
  });
  await t.test('reads custom colors', () => {
    const s = parseValorant('0;P;c;8;u;FF8000FF;d;1;z;3;a;0.5');
    assert.deepEqual(s.color, [255, 128, 0]);
    assert.equal(s.alpha, 1);
    assert.deepEqual(s.dot, { enabled: true, size: 3, alpha: 0.5 });
    assert.deepEqual(parseValorant('0;P;c;8;u;00FF00').color, [0, 255, 0]);
    assert.deepEqual(parseValorant('0;P;c;8').color, [255, 255, 255]);
  });
  await t.test('ignores the ADS and scope sections', () => {
    const s = parseValorant('0;s;1;P;c;1;0b;0;1b;0;d;1;A;c;7;0l;9;S;c;0');
    assert.deepEqual(s.color, [0, 255, 0]);
    assert.deepEqual(s.lines, []);
    assert.ok(s.dot.enabled);
  });
  await t.test('reads a separate vertical length', () => {
    const [line] = parseValorant('0;P;0g;1;0l;4;0v;9').lines;
    assert.deepEqual([line.length, line.vLength], [4, 9]);
  });
  await t.test('accepts surrounding spaces and quotes', () => {
    assert.equal(parseValorant('  "0;P;h;0"\n').outline.mode, 'none');
  });
  await t.test('rejects invalid codes', () => {
    for (const code of ['hello there', '0;P;c;5;0l', '0;P;0l;abc']) assert.throws(() => parseValorant(code), code);
  });
});

test('parseCs2', async (t) => {
  await t.test('decodes the library example', () => {
    const s = parseCs2(CS2_EXAMPLE);
    assert.deepEqual([s.game, s.refHeight, s.style], ['cs2', 768, 'cross']);
    assert.deepEqual(s.color, [255, 0, 0]);
    assert.equal(s.alpha, 1);
    assert.equal(s.outline.mode, 'none');
    assert.deepEqual([s.dot.enabled, s.dot.size], [true, 1]);
    assert.deepEqual(s.lines, [{ thickness: 1, length: 5, vLength: 5, offset: 0, alpha: 1 }]);
  });
  await t.test('reads T style, half outline, opacity and negative gap', () => {
    const s = cs2();
    assert.ok(s.tStyle);
    assert.deepEqual([s.outline.mode, s.outline.thickness], ['half', 1]);
    assert.deepEqual(s.outline.color, [10, 20, 30]);
    assert.ok(Math.abs(s.alpha - 128 / 255) < 1e-9);
    assert.equal(s.lines[0].offset, -2);
    assert.equal(s.refHeight, 1080);
  });
  await t.test('maps the crosshair styles', () => {
    const expected = { 1: 'circle', 3: 'circle', 6: 'dot', 8: 'square', 9: 'quad' };
    for (const [style, name] of Object.entries(expected)) assert.equal(cs2({ style: Number(style) }).style, name);
  });
  await t.test('accepts CSGO- codes from the CS2 era (legacy-v4)', () => {
    const code = encodeCrosshair({ ...CS2_BASE, format: 'legacy-v4', gap: 3 });
    assert.ok(code.startsWith('CSGO-'));
    const { outline } = parseCs2(code);
    assert.equal(outline.mode, 'half');
    assert.deepEqual(outline.color, [0, 0, 0]);
  });
  await t.test('rejects old CS:GO codes and wrong checksums', () => {
    assert.throws(() => parseCs2('CSGO-O4Jsi-V36wY-rTMGK-9w7qF-jQ8WB'));
    assert.throws(() => parseCs2(`${CS2_EXAMPLE.slice(0, -1)}f`));
  });
});

test('parseCrosshairCode detects the game', () => {
  assert.equal(parseCrosshairCode(` ${CS2_EXAMPLE} `).game, 'cs2');
  assert.equal(parseCrosshairCode('0;P;c;1').game, 'valorant');
  assert.throws(() => parseCrosshairCode(''));
  assert.throws(() => parseCrosshairCode('abc'));
});

test('layout of Valorant crosshairs', async (t) => {
  const spec = parseValorant('0;P;h;0;1b;0;0t;2;0l;6;0o;3;0a;1');

  await t.test('scale 1 when the window matches the Valorant resolution', () => {
    const l = layout(spec, 1080, 1080);
    assert.deepEqual(rightBar(l), { x: 3, y: -1, w: 6, h: 2, alpha: 1 });
    assert.equal(l.fills.length, 4);
    assert.equal(l.outlines.length, 0);
  });
  await t.test('scales with the window height', () => {
    const { x, w, h } = rightBar(layout(spec, 2160, 1080));
    assert.deepEqual([x, w, h], [6, 12, 4]);
  });
  await t.test('shrinks when the Valorant resolution is higher', () => {
    assert.equal(rightBar(layout(spec, 1080, 1440)).w, Math.round(6 * 0.75));
  });
  await t.test('never vanishes due to rounding', () => {
    const { w, h } = layout(parseValorant('0;P;0t;1;0l;1'), 300, 1080).fills.find((f) => f.x > 0);
    assert.ok(w >= 1 && h >= 1);
  });
  await t.test('draws a full outline all around', () => {
    const { fills, outlines } = layout(parseValorant('0;P;1b;0;t;2'), 1080, 1080);
    assert.equal(outlines[0].x, fills[0].x - 2);
    assert.equal(outlines[0].w, fills[0].w + 4);
    assert.equal(outlines[0].h, fills[0].h + 4);
  });
});

test('layout of CS2 crosshairs', async (t) => {
  const l = layout(cs2({ screenHeight: 768, gap: 2, length: 5, thickness: 1, alpha: 255 }), 1536, 1080);
  const bar = rightBar(l);

  await t.test('scales from the height in the code, not the Valorant resolution', () => {
    assert.deepEqual([bar.w, bar.h], [10, 2]);
  });
  await t.test('T style has no top bar', () => {
    assert.ok(!l.fills.some((f) => f.y < 0 && f.h > f.w));
  });
  await t.test('half outline covers only the top and left', () => {
    const outline = l.outlines[l.fills.indexOf(bar)];
    assert.deepEqual(outline, { x: bar.x - 2, y: bar.y - 2, w: bar.w + 2, h: bar.h + 2 });
  });
  await t.test('circle style becomes a ring', () => {
    const { shapes } = layout(cs2({ style: 3 }), 1080, 1080);
    assert.deepEqual(
      shapes.map((s) => s.kind),
      ['ring'],
    );
  });
});
