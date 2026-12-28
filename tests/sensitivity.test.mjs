import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, convertSens, cmPer360, degreesPerCount, verticalFov } from '../js/sensitivity.js';

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test('converts sensitivity between CS2 and Valorant', () => {
  near(convertSens('cs2', 'valorant', 1.5), 0.4714, 1e-3);
  near(convertSens('valorant', 'cs2', 0.4), 1.2727, 1e-3);
});

test('computes the mouse travel for a full turn', () => {
  near(cmPer360('cs2', 1, 400), 103.9, 0.1);
});

test('computes degrees per mouse count', () => {
  assert.equal(degreesPerCount('cs2', 2), 0.044);
  assert.throws(() => degreesPerCount('unknown', 1), /Unknown game/);
});

// Expected values checked with independent converters (aimhub.gg, senscalc.org).
test('converts Rainbow Six Siege sensitivity', () => {
  near(convertSens('cs2', 'r6', 2), 7.68, 0.01);
  near(convertSens('valorant', 'r6', 0.5), 6.11, 0.01);
  near(convertSens('r6', 'cs2', 8), 2.084, 1e-3);
  near(cmPer360('r6', 8, 800), 24.9, 0.1);
});

test('verticalFov', async (t) => {
  await t.test('CS2 and Valorant ignore the chosen FOV', () => {
    assert.equal(verticalFov('cs2', 60), GAMES.cs2.verticalFov);
    assert.equal(verticalFov('valorant', 60), GAMES.valorant.verticalFov);
  });
  await t.test('Siege uses the chosen FOV, limited to 60-90', () => {
    assert.equal(verticalFov('r6', 75), 75);
    assert.equal(verticalFov('r6', 20), 60);
    assert.equal(verticalFov('r6', 120), 90);
  });
  await t.test('Siege without a FOV uses the default', () => {
    assert.equal(verticalFov('r6', NaN), GAMES.r6.verticalFov);
    assert.equal(verticalFov('r6', undefined), GAMES.r6.verticalFov);
  });
});
