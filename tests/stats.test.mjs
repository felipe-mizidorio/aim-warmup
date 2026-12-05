import { saveSession, loadHistory, clearHistory, stepsForMode, summarize, compareStep, worstTechnique, MODE_METRICS } from '../js/stats.js';

const a = (c, m) => { if (!c) throw new Error('FALHOU: ' + m); console.log('ok', m); };

// localStorage falso para rodar no Node
const store = { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; }, removeItem(k) { delete this.data[k]; } };

const flick = (hits, seconds) => ({ key: 'flick', name: 'Flicks', seconds, metrics: { hits } });
const reaction = (ms) => ({ key: 'reaction', name: 'Reação', seconds: 60, metrics: { avgReactionMs: ms } });

a(loadHistory(store).length === 0, 'histórico começa vazio');
store.data['aim-warmup:history'] = '{corrompido';
a(loadHistory(store).length === 0, 'histórico corrompido não quebra');
clearHistory(store);

saveSession({ date: '2026-12-01', kind: 'flick', steps: [flick(60, 60)] }, store);
saveSession({ date: '2026-12-02', kind: 'routine', steps: [flick(75, 75), reaction(300)] }, store);
const h = loadHistory(store);
a(h.length === 2, 'salva duas sessões');

const pts = stepsForMode(h, 'flick');
a(pts.length === 2 && pts[0].value === 60 && pts[1].value === 60, 'alvos/min normaliza pela duração (60 em 60s = 75 em 75s)');

const s = summarize(pts, 'flick');
a(s.best === 60 && s.recentAvg === 60, 'resumo: melhor e média');

const rec = compareStep(h, flick(70, 60));
a(rec.isRecord && Math.abs(rec.vsAvg - 1 / 6) < 1e-9, 'recorde de flick e +16,7% sobre a média');

const slower = compareStep(h, reaction(330));
a(!slower.isRecord && slower.vsAvg < 0, 'reação mais lenta não é recorde e fica negativa');
const faster = compareStep(h, reaction(250));
a(faster.isRecord && faster.vsAvg > 0, 'reação mais rápida é recorde (menor é melhor)');

a(compareStep(h, { key: 'tracking', seconds: 60, metrics: { accuracy: 0.5 } }).first, 'primeira vez num modo');
a(compareStep(h, { key: 'modo-sem-metrica', seconds: 60, metrics: {} }) === null, 'modo sem métrica no Progresso não quebra o resultado');

// ---------- Movimentação: separado por jogo ----------
const peek = (cleanKills) => ({ key: 'peek', name: 'Peek e atire', seconds: 60, metrics: { cleanKills } });
const mh = [
  { date: '2026-12-03', game: 'cs2', kind: 'peek', steps: [peek(10)] },
  { date: '2026-12-03', game: 'cs2', kind: 'flick', steps: [flick(60, 60)] },
  { date: '2026-12-01', kind: 'peek', steps: [peek(30)] }, // histórico antigo sem jogo
];
a(compareStep(mh, peek(12), 'valorant').first, 'movimento: sessão de CS2 não conta para o Valorant');
a(compareStep(mh, peek(12), 'cs2').vsAvg > 0, 'movimento: compara só com o mesmo jogo');
a(!compareStep(mh, flick(60, 60), 'valorant').first, 'mira: continua misturando os jogos');
a(stepsForMode(mh, 'peek', 'cs2').length === 1, 'histórico antigo sem jogo fica fora dos modos de movimento');
a(MODE_METRICS.bhop.higherIsBetter === false && MODE_METRICS.counterstrafe.perGame, 'métricas de movimento: bunny hop menor é melhor, todos por jogo');
a(MODE_METRICS.counterstrafe.value({ seconds: 60, metrics: { accuratePct: 0.5 } }) === 50, 'counter-strafe: % de tiros parados');

const worst = worstTechnique([
  { key: 'counterstrafe', vsAvg: -0.1 }, { key: 'peek', vsAvg: -0.3 }, null, { key: 'flick', vsAvg: -0.9 }, { key: 'bhop', vsAvg: 0.2 },
]);
a(worst === 'peek', 'pior técnica: a mais abaixo da média, ignorando modos de mira e vazios');
a(worstTechnique([{ key: 'peek', vsAvg: 0.1 }, null]) === null, 'pior técnica: nenhuma abaixo da média → nada');
