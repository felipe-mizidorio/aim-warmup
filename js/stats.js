// Histórico de sessões, salvo no próprio navegador (localStorage).
//
// Cada sessão: { date, game, sens, kind: 'routine' | <modo>, steps: [{ key, name, seconds, metrics }] }
// Os gráficos usam uma métrica por modo que não depende da duração da etapa
// (um modo sozinho dura 60 s, na rotina dura 75 s), para dar para comparar.

const KEY = 'aim-warmup:history';
const MAX_SESSIONS = 1000;

export const MODE_METRICS = {
  flick: {
    label: 'Alvos por minuto', unit: '/min', higherIsBetter: true,
    value: (s) => (s.metrics.hits ?? 0) / (s.seconds / 60),
    format: (v) => v.toFixed(1),
  },
  tracking: {
    label: 'Tempo na mira', unit: '%', higherIsBetter: true,
    value: (s) => (s.metrics.accuracy == null ? null : s.metrics.accuracy * 100),
    format: (v) => v.toFixed(1),
  },
  headshot: {
    label: 'Headshots por minuto', unit: '/min', higherIsBetter: true,
    value: (s) => (s.metrics.headshots ?? 0) / (s.seconds / 60),
    format: (v) => v.toFixed(1),
  },
  reaction: {
    label: 'Tempo de reação médio', unit: ' ms', higherIsBetter: false,
    value: (s) => s.metrics.avgReactionMs ?? null,
    format: (v) => Math.round(v).toString(),
  },
  // Movimentação: a física muda entre CS2 e Valorant, então recordes e médias são por jogo.
  counterstrafe: {
    label: 'Tiros parados', unit: '%', higherIsBetter: true, perGame: true,
    value: (s) => (s.metrics.accuratePct == null ? null : s.metrics.accuratePct * 100),
    format: (v) => v.toFixed(1),
  },
  peek: cleanKillsMetric(),
  widepeek: cleanKillsMetric(),
  crouchpeek: cleanKillsMetric(),
  jiggle: {
    label: 'Peeks seguros', unit: '%', higherIsBetter: true, perGame: true,
    value: (s) => (s.metrics.safePct == null ? null : s.metrics.safePct * 100),
    format: (v) => v.toFixed(1),
  },
  bhop: {
    label: 'Melhor percurso', unit: ' s', higherIsBetter: false, perGame: true,
    value: (s) => s.metrics.bestRunS ?? null,
    format: (v) => v.toFixed(2),
  },
};

function cleanKillsMetric() {
  return {
    label: 'Abates limpos por minuto', unit: '/min', higherIsBetter: true, perGame: true,
    value: (s) => (s.metrics.cleanKills ?? 0) / (s.seconds / 60),
    format: (v) => v.toFixed(1),
  };
}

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

/** Todas as etapas de um modo, em ordem cronológica, com o valor da métrica principal. */
export function stepsForMode(history, key, game = null) {
  const m = MODE_METRICS[key];
  const out = [];
  for (const session of history) {
    if (m.perGame && game && session.game !== game) continue;
    for (const step of session.steps) {
      if (step.key !== key) continue;
      const value = m.value(step);
      if (value == null || !Number.isFinite(value)) continue;
      out.push({ date: session.date, game: session.game, kind: session.kind, value, step });
    }
  }
  return out;
}

/** Resumo de um modo: melhor valor, média das últimas `recent` e total de etapas. */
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
 * Compara uma etapa recém-jogada com o histórico anterior (sem ela).
 * Retorna { value, isRecord, vsAvg } onde vsAvg é a diferença percentual em
 * relação à média das últimas 5 (positiva = melhor).
 */
export function compareStep(previousHistory, step, game = null) {
  const m = MODE_METRICS[step.key];
  if (!m) return null;
  const value = m.value(step);
  if (value == null || !Number.isFinite(value)) return null;
  const prev = summarize(stepsForMode(previousHistory, step.key, game), step.key);
  if (!prev.count) return { value, isRecord: false, first: true, vsAvg: null };
  const isRecord = m.higherIsBetter ? value > prev.best : value < prev.best;
  const diff = prev.recentAvg ? (value - prev.recentAvg) / prev.recentAvg : null;
  return { value, isRecord, first: false, vsAvg: diff == null ? null : (m.higherIsBetter ? diff : -diff) };
}

/**
 * Pior técnica de movimento do dia: a etapa que ficou mais abaixo da própria
 * média recente (em %, para comparar unidades diferentes). Recebe
 * [{ key, vsAvg } | null]; devolve a chave ou null se nenhuma ficou abaixo.
 */
export function worstTechnique(comparisons) {
  let worst = null;
  for (const c of comparisons) {
    if (!c || c.vsAvg == null || c.vsAvg >= 0 || !MODE_METRICS[c.key]?.perGame) continue;
    if (!worst || c.vsAvg < worst.vsAvg) worst = c;
  }
  return worst ? worst.key : null;
}
