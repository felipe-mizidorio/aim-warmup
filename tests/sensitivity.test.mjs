import test from 'node:test';
import assert from 'node:assert/strict';
import { convertSens, cmPer360, degreesPerCount } from '../js/sensitivity.js';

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
