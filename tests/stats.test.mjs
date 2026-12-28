import test from 'node:test';
import assert from 'node:assert/strict';
import { saveSession, loadHistory, clearHistory, stepsForMode, summarize, compareStep } from '../js/stats.js';

const HISTORY_KEY = 'aim-warmup:history';

/** Fake localStorage, to run in Node. */
function fakeStorage(data = {}) {
  return {
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

const flick = (hits, seconds) => ({ key: 'flick', name: 'Flicks', seconds, metrics: { hits } });
const reaction = (ms) => ({ key: 'reaction', name: 'Reação', seconds: 60, metrics: { avgReactionMs: ms } });

function historyOf(...sessions) {
  const storage = fakeStorage();
  for (const session of sessions) saveSession(session, storage);
  return loadHistory(storage);
}

test('loading and saving', async (t) => {
  await t.test('history starts empty', () => {
    assert.deepEqual(loadHistory(fakeStorage()), []);
  });
  await t.test('corrupted history does not break the game', () => {
    assert.deepEqual(loadHistory(fakeStorage({ [HISTORY_KEY]: '{corrupted' })), []);
  });
  await t.test('clearing removes every session', () => {
    const storage = fakeStorage();
    saveSession({ date: '2026-12-01', kind: 'flick', steps: [flick(60, 60)] }, storage);
    assert.equal(loadHistory(storage).length, 1);
    clearHistory(storage);
    assert.deepEqual(loadHistory(storage), []);
  });
});

test('metrics and records', async (t) => {
  const history = historyOf(
    { date: '2026-12-01', kind: 'flick', steps: [flick(60, 60)] },
    { date: '2026-12-02', kind: 'routine', steps: [flick(75, 75), reaction(300)] },
  );

  await t.test('targets per minute do not depend on the duration', () => {
    const points = stepsForMode(history, 'flick');
    assert.deepEqual(
      points.map((p) => p.value),
      [60, 60],
    );
    const { best, recentAvg } = summarize(points, 'flick');
    assert.deepEqual([best, recentAvg], [60, 60]);
  });
  await t.test('more flick targets is a record', () => {
    const result = compareStep(history, flick(70, 60));
    assert.ok(result.isRecord);
    assert.ok(Math.abs(result.vsAvg - 1 / 6) < 1e-9);
  });
  await t.test('for reaction time, lower is better', () => {
    const slower = compareStep(history, reaction(330));
    assert.ok(!slower.isRecord && slower.vsAvg < 0);
    const faster = compareStep(history, reaction(250));
    assert.ok(faster.isRecord && faster.vsAvg > 0);
  });
  await t.test('detects the first time in a mode', () => {
    assert.ok(compareStep(history, { key: 'tracking', seconds: 60, metrics: { accuracy: 0.5 } }).first);
  });
});

test('difficulty levels', async (t) => {
  const history = historyOf(
    { date: '2026-12-01', kind: 'flick', steps: [flick(60, 60)] }, // before levels existed
    { date: '2026-12-02', kind: 'flick', level: 'medio', steps: [flick(66, 60)] }, // legacy Portuguese key
    { date: '2026-12-03', kind: 'flick', level: 'insano', steps: [flick(30, 60)] },
    { date: '2026-12-04', kind: 'flick', level: 'insane', steps: [flick(32, 60)] },
  );
  const values = (level) => stepsForMode(history, 'flick', level).map((p) => p.value);

  await t.test('sessions without a level count as Medium', () => {
    assert.deepEqual(values('medium'), [60, 66]);
  });
  await t.test('sessions with legacy keys are grouped with the current ones', () => {
    assert.deepEqual(values('insane'), [30, 32]);
    assert.ok(stepsForMode(history, 'flick', 'insane').every((p) => p.level === 'insane'));
  });
  await t.test('a level never played is empty', () => {
    assert.deepEqual(values('easy'), []);
  });
  await t.test('without a level, everything is included', () => {
    assert.equal(values(undefined).length, 4);
  });
  await t.test('records are compared within the same level', () => {
    assert.ok(compareStep(history, flick(40, 60), 'insane').isRecord);
    assert.ok(!compareStep(history, flick(40, 60), 'medium').isRecord);
    assert.ok(compareStep(history, flick(10, 60), 'hard').first);
  });
});
