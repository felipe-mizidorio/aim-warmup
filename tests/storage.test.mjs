import test from 'node:test';
import assert from 'node:assert/strict';
import { storageKey } from '../js/storage.js';

test('the live game keeps the keys players already have', () => {
  for (const path of ['/', '/index.html', '/aim-warmup/', '/aim-warmup/index.html']) {
    assert.equal(storageKey('history', path), 'aim-warmup:history');
  }
  assert.equal(storageKey('settings'), 'aim-warmup:settings');
});

test('the test version uses its own keys', () => {
  for (const path of ['/aim-warmup/develop/', '/aim-warmup/develop/index.html']) {
    assert.equal(storageKey('history', path), 'aim-warmup-develop:history');
  }
});
