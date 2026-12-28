import { levelKey } from './difficulty.js';
import { storageKey } from './storage.js';

// Session history, saved in the browser itself (localStorage).
//
// Each session: { date, game, sens, level, kind: 'routine' | <mode>, steps: [{ key, name, seconds, metrics }] }
// `level` is the difficulty level (js/difficulty.js). Sessions saved before
// levels existed do not have the field and count as Medium, the game as it was.
// Records, averages and charts always cover a single level, to compare like with like.
// Charts use one metric per mode that does not depend on the step duration
// (a single mode lasts 60 s, a routine step 75 s), so they can be compared.

const KEY = storageKey('history');
const MAX_SESSIONS = 1000;

export const MODE_METRICS = {
  flick: {
    label: 'Alvos por minuto',
    unit: '/min',
    higherIsBetter: true,
    value: (s) => (s.metrics.hits ?? 0) / (s.seconds / 60),
    format: (v) => v.toFixed(1),
  },
  tracking: {
    label: 'Tempo na mira',
    unit: '%',
    higherIsBetter: true,
    value: (s) => (s.metrics.accuracy == null ? null : s.metrics.accuracy * 100),
    format: (v) => v.toFixed(1),
  },
  headshot: {
    label: 'Headshots por minuto',
    unit: '/min',
    higherIsBetter: true,
    value: (s) => (s.metrics.headshots ?? 0) / (s.seconds / 60),
    format: (v) => v.toFixed(1),
  },
  reaction: {
    label: 'Tempo de reação médio',
    unit: ' ms',
    higherIsBetter: false,
    value: (s) => s.metrics.avgReactionMs ?? null,
    format: (v) => Math.round(v).toString(),
  },
};

export function loadHistory(storage = localStorage) {
  try {
    const list = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveSession(session, storage = localStorage) {
  const list = loadHistory(storage);
  list.push(session);
  storage.setItem(KEY, JSON.stringify(list.slice(-MAX_SESSIONS)));
  return list;
}

export function clearHistory(storage = localStorage) {
  storage.removeItem(KEY);
}

/** Level of a saved session (handles sessions without a level and legacy keys). */
export const sessionLevel = (session) => levelKey(session.level);

/**
 * All steps of a mode, in chronological order, with the value of its main metric.
 * With `level`, only the sessions at that difficulty level.
 */
export function stepsForMode(history, key, level) {
  const m = MODE_METRICS[key];
  const out = [];
  for (const session of history) {
    if (level && sessionLevel(session) !== level) continue;
    for (const step of session.steps) {
      if (step.key !== key) continue;
      const value = m.value(step);
      if (value == null || !Number.isFinite(value)) continue;
      out.push({
        date: session.date,
        game: session.game,
        kind: session.kind,
        level: sessionLevel(session),
        value,
        step,
      });
    }
  }
  return out;
}

/** Summary of a mode: best value, average of the last `recent` steps and step count. */
export function summarize(points, key, recent = 5) {
  if (!points.length) return { count: 0, best: null, recentAvg: null };
  const better = MODE_METRICS[key].higherIsBetter ? Math.max : Math.min;
  const last = points.slice(-recent).map((p) => p.value);
  return {
    count: points.length,
    best: better(...points.map((p) => p.value)),
    recentAvg: last.reduce((a, b) => a + b, 0) / last.length,
  };
}

/**
 * Compares a step that was just played with the previous history (without it), at the same level.
 * Returns { value, isRecord, vsAvg } where vsAvg is the relative difference from
 * the average of the last 5 (positive = better).
 */
export function compareStep(previousHistory, step, level) {
  const m = MODE_METRICS[step.key];
  const value = m.value(step);
  if (value == null || !Number.isFinite(value)) return null;
  const prev = summarize(stepsForMode(previousHistory, step.key, level), step.key);
  if (!prev.count) return { value, isRecord: false, first: true, vsAvg: null };
  const isRecord = m.higherIsBetter ? value > prev.best : value < prev.best;
  const diff = prev.recentAvg ? (value - prev.recentAvg) / prev.recentAvg : null;
  return { value, isRecord, first: false, vsAvg: diff == null ? null : m.higherIsBetter ? diff : -diff };
}
