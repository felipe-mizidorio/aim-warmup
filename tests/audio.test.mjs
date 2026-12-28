import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSound,
  comboSemitones,
  semitoneFactor,
  gainFor,
  SOUND_DEFAULTS,
  COMBO_SCALE,
  COMBO_TOP,
} from '../js/audio.js';

const near = (x, y) => Math.abs(x - y) < 1e-9;

test('saved sound settings', async (t) => {
  await t.test('missing or broken settings use the defaults', () => {
    assert.deepEqual(normalizeSound(undefined), SOUND_DEFAULTS);
    assert.equal(normalizeSound('garbage').volume, SOUND_DEFAULTS.volume);
    assert.equal(normalizeSound({ volume: 'abc' }).volume, SOUND_DEFAULTS.volume);
  });
  await t.test('volume is clamped to 0..1', () => {
    assert.equal(normalizeSound({ volume: 3 }).volume, 1);
    assert.equal(normalizeSound({ volume: -1 }).volume, 0);
  });
  await t.test('shot and hit toggles are independent', () => {
    const s = normalizeSound({ shot: false });
    assert.equal(s.shot, false);
    assert.equal(s.hit, true);
  });
  await t.test('muted only accepts booleans', () => {
    assert.equal(normalizeSound({ muted: 'yes' }).muted, false);
  });
});

test('hit combo', async (t) => {
  await t.test('the first hit plays the base pitch', () => {
    assert.equal(comboSemitones(0), 0);
    assert.equal(comboSemitones(1), 0);
  });
  await t.test('consecutive hits climb the scale', () => {
    COMBO_SCALE.forEach((n, i) => assert.equal(comboSemitones(i + 1), n));
    assert.ok(COMBO_SCALE.every((n, i) => i === 0 || n > COMBO_SCALE[i - 1]));
  });
  await t.test('past the top it uses only the highest notes and never repeats the previous one', () => {
    let prev = comboSemitones(COMBO_SCALE.length);
    const distinct = new Set();
    for (let k = 1; k <= 200; k++) {
      const n = comboSemitones(COMBO_SCALE.length + k, prev);
      assert.ok(COMBO_TOP.includes(n));
      assert.notEqual(n, prev);
      distinct.add(n);
      prev = n;
    }
    assert.equal(distinct.size, COMBO_TOP.length);
  });
  await t.test('a random value at the upper limit does not repeat the note', () => {
    assert.notEqual(
      comboSemitones(50, 12, () => 0.999),
      12,
    );
  });
});

test('twelve semitones are one octave', () => {
  assert.ok(near(semitoneFactor(12), 2));
});

test('volume curve', () => {
  assert.equal(gainFor(0), 0);
  assert.equal(gainFor(1), 1);
  assert.ok(near(gainFor(0.5), 0.25));
});
