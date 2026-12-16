import { saveSession, loadHistory, clearHistory, stepsForMode, summarize, compareStep } from '../js/stats.js';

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

// ---------- Níveis de dificuldade ----------
clearHistory(store);
saveSession({ date: '2026-12-01', kind: 'flick', steps: [flick(60, 60)] }, store);                  // antiga, sem nível = Médio
saveSession({ date: '2026-12-02', kind: 'flick', level: 'medio', steps: [flick(66, 60)] }, store);
saveSession({ date: '2026-12-03', kind: 'flick', level: 'insano', steps: [flick(30, 60)] }, store);
const hl = loadHistory(store);
a(stepsForMode(hl, 'flick', 'medio').length === 2, 'sessão sem nível conta como Médio');
a(stepsForMode(hl, 'flick', 'insano').length === 1 && stepsForMode(hl, 'flick', 'insano')[0].level === 'insano', 'Insano separado do Médio');
a(stepsForMode(hl, 'flick', 'facil').length === 0, 'nível nunca jogado fica vazio');
a(stepsForMode(hl, 'flick').length === 3, 'sem nível, junta tudo');
a(compareStep(hl, flick(40, 60), 'insano').isRecord, 'recorde comparado só dentro do Insano (40 > 30)');
a(!compareStep(hl, flick(40, 60), 'medio').isRecord, 'no Médio, 40 não é recorde (melhor é 66)');
a(compareStep(hl, flick(10, 60), 'dificil').first, 'primeira vez no Difícil');
