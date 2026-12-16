import { LEVELS, LEVEL_KEYS, DEFAULT_LEVEL, levelKey, levelParams } from '../js/difficulty.js';

const a = (c, m) => { if (!c) throw new Error('FALHOU: ' + m); console.log('ok', m); };

a(LEVEL_KEYS.join() === 'facil,medio,dificil,insano', 'quatro níveis em ordem');
a(DEFAULT_LEVEL === 'medio' && levelKey(undefined) === 'medio' && levelKey('xyz') === 'medio', 'nível padrão é o Médio');
a(levelKey('insano') === 'insano', 'nível válido é mantido');
a(levelKey('__proto__') === 'medio' && levelKey('toString') === 'medio', 'nomes estranhos não viram nível');

// Subir o nível sempre diminui o tamanho dos alvos, em todos os modos.
const size = { flick: (p) => p.radius, tracking: (p) => p.radius, headshot: (p) => p.headR, reaction: (p) => p.radius };
for (const [mode, get] of Object.entries(size)) {
  const values = LEVEL_KEYS.map((l) => get(levelParams(l, mode)));
  a(values.every((v, i) => i === 0 || v < values[i - 1]), `${mode}: alvo menor a cada nível (${values.join(' > ')})`);
}

// O Médio é o jogo de antes dos níveis (para o histórico antigo continuar comparável).
const m = LEVELS.medio;
a(m.flick.radius === 0.35 && m.flick.area.x === 6 && !m.flick.lifetime && !m.flick.move && !m.flick.distractors && !m.flick.missPenalty, 'Médio = Flicks de antes');
a(m.tracking.radius === 0.45 && m.tracking.speed.min === 3 && m.tracking.speed.max === 6.5, 'Médio = Tracking de antes');
a(m.headshot.headR === 0.2 && m.headshot.yawOffset.max === 14 && !m.headshot.lifetime, 'Médio = Headshot de antes');
a(m.reaction.radius === 0.35 && m.reaction.timeout === 1.5 && !m.reaction.distractorChance, 'Médio = Reação de antes');

// Os outros ajustes também ficam mais difíceis (ou iguais) a cada nível.
const nonDecreasing = (vals) => vals.every((v, i) => i === 0 || v >= vals[i - 1]);
const per = (mode, f) => LEVEL_KEYS.map((l) => f(levelParams(l, mode)));
a(nonDecreasing(per('flick', (p) => p.area.x)) && nonDecreasing(per('flick', (p) => p.gap)), 'Flicks: alvos mais espalhados');
a(nonDecreasing(per('flick', (p) => p.missPenalty)) && nonDecreasing(per('flick', (p) => p.distractors)), 'Flicks: mais penalidade e distratores');
a(nonDecreasing(per('flick', (p) => p.move?.speed ?? 0)), 'Flicks: alvos mais rápidos');
a(nonDecreasing(per('flick', (p) => (p.lifetime ? 1 / p.lifetime : 0))), 'Flicks: alvos somem mais cedo');
a(nonDecreasing(per('tracking', (p) => p.speed.max)) && nonDecreasing(per('tracking', (p) => 1 / p.turnEvery.max)), 'Tracking: mais rápido e muda mais de direção');
a(nonDecreasing(per('headshot', (p) => p.yawOffset.max)) && nonDecreasing(per('headshot', (p) => p.move?.speed ?? 0)), 'Headshot: mais longe e mais rápido');
a(nonDecreasing(per('reaction', (p) => 1 / p.timeout)) && nonDecreasing(per('reaction', (p) => p.distractorChance)), 'Reação: menos tempo e mais distratores');

// Os alvos do Flicks cabem na sala (parede lateral em x = ±20, a 12 de distância).
a(LEVEL_KEYS.every((l) => levelParams(l, 'flick').area.x + 1 < 20), 'Flicks: área dentro da sala');
