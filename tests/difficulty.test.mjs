import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, LEVEL_KEYS, DEFAULT_LEVEL, levelKey, levelParams } from '../js/difficulty.js';

/** One value per level, from the easiest to the hardest. */
const perLevel = (mode, get) => LEVEL_KEYS.map((level) => get(levelParams(level, mode)));

const assertIncreasing = (values) =>
  assert.ok(
    values.every((v, i) => i === 0 || v > values[i - 1]),
    `not increasing: ${values}`,
  );
const assertNonDecreasing = (values) =>
  assert.ok(
    values.every((v, i) => i === 0 || v >= values[i - 1]),
    `decreases: ${values}`,
  );

test('there are four levels, in order', () => {
  assert.deepEqual(LEVEL_KEYS, ['easy', 'medium', 'hard', 'insane']);
});

test('levelKey', async (t) => {
  await t.test('keeps valid levels', () => {
    for (const level of LEVEL_KEYS) assert.equal(levelKey(level), level);
  });
  await t.test('falls back to Medium', () => {
    assert.equal(DEFAULT_LEVEL, 'medium');
    for (const value of [undefined, null, 'xyz', '__proto__', 'toString']) assert.equal(levelKey(value), 'medium');
  });
  await t.test('still understands the Portuguese keys saved by older versions', () => {
    assert.deepEqual(['facil', 'medio', 'dificil', 'insano'].map(levelKey), LEVEL_KEYS);
  });
});

test('targets get smaller at every level, in every mode', () => {
  const size = {
    flick: (p) => p.radius,
    tracking: (p) => p.radius,
    headshot: (p) => p.headR,
    reaction: (p) => p.radius,
  };
  for (const [mode, get] of Object.entries(size)) assertIncreasing(perLevel(mode, (p) => -get(p)));
});

test('Medium is the game as it was before levels, so old history stays comparable', () => {
  const { flick, tracking, headshot, reaction } = LEVELS.medium;
  assert.deepEqual([flick.radius, flick.area.x], [0.35, 6]);
  assert.ok(!flick.lifetime && !flick.move && !flick.distractors && !flick.missPenalty);
  assert.deepEqual([tracking.radius, tracking.speed.min, tracking.speed.max], [0.45, 3, 6.5]);
  assert.deepEqual([headshot.headR, headshot.yawOffset.max], [0.2, 14]);
  assert.ok(!headshot.lifetime);
  assert.deepEqual([reaction.radius, reaction.timeout], [0.35, 1.5]);
  assert.ok(!reaction.distractorChance);
});

test('the other settings never get easier as the level goes up', async (t) => {
  await t.test('flick', () => {
    assertNonDecreasing(perLevel('flick', (p) => p.area.x));
    assertNonDecreasing(perLevel('flick', (p) => p.gap));
    assertNonDecreasing(perLevel('flick', (p) => p.missPenalty));
    assertNonDecreasing(perLevel('flick', (p) => p.distractors));
    assertNonDecreasing(perLevel('flick', (p) => p.move?.speed ?? 0));
    assertNonDecreasing(perLevel('flick', (p) => (p.lifetime ? 1 / p.lifetime : 0)));
  });
  await t.test('tracking', () => {
    assertNonDecreasing(perLevel('tracking', (p) => p.speed.max));
    assertNonDecreasing(perLevel('tracking', (p) => 1 / p.turnEvery.max));
  });
  await t.test('headshot', () => {
    assertNonDecreasing(perLevel('headshot', (p) => p.yawOffset.max));
    assertNonDecreasing(perLevel('headshot', (p) => p.move?.speed ?? 0));
  });
  await t.test('reaction', () => {
    assertNonDecreasing(perLevel('reaction', (p) => 1 / p.timeout));
    assertNonDecreasing(perLevel('reaction', (p) => p.distractorChance));
  });
});

test('flick targets fit in the room (side walls at x = ±20)', () => {
  for (const x of perLevel('flick', (p) => p.area.x)) assert.ok(x + 1 < 20);
});
