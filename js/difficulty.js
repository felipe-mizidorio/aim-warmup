// Difficulty levels of the aim modes.
//
// Medium is the game as it was before levels existed, so old sessions (saved
// without a level) count as Medium in the Progress screen.
//
// Higher levels always shrink the targets. Depending on the mode, they also change:
//   lifetime      seconds until the target disappears on its own (null = never)
//   move          speed (units/s) and whether it changes direction (turn)
//   spread        how far targets appear (from the crosshair or from each other)
//   missPenalty   points lost per missed shot
//   distractors   blue targets that must NOT be shot

export const DEFAULT_LEVEL = 'medium';

export const LEVELS = {
  easy: {
    label: 'Fácil',
    summary: 'Alvos maiores e mais perto uns dos outros. Sem penalidade.',
    flick: {
      radius: 0.5,
      area: { x: 4.5, yMin: -1, yMax: 3 },
      gap: 1.2,
      lifetime: null,
      move: null,
      missPenalty: 0,
      distractors: 0,
    },
    tracking: { radius: 0.6, speed: { min: 2, max: 4.5 }, turnEvery: { min: 0.4, max: 1.4 }, vy: 1.0 },
    headshot: { headR: 0.27, yawOffset: { min: 2, max: 10 }, lifetime: null, move: null, missPenalty: 0 },
    reaction: { radius: 0.5, offset: { min: 1, max: 4 }, timeout: 2.0, missPenalty: 0, distractorChance: 0 },
  },
  medium: {
    label: 'Médio',
    summary: 'O jogo padrão: alvos parados e sem penalidade.',
    flick: {
      radius: 0.35,
      area: { x: 6, yMin: -1.5, yMax: 3.5 },
      gap: 1.4,
      lifetime: null,
      move: null,
      missPenalty: 0,
      distractors: 0,
    },
    tracking: { radius: 0.45, speed: { min: 3, max: 6.5 }, turnEvery: { min: 0.25, max: 1.1 }, vy: 1.6 },
    headshot: { headR: 0.2, yawOffset: { min: 2, max: 14 }, lifetime: null, move: null, missPenalty: 0 },
    reaction: { radius: 0.35, offset: { min: 1, max: 6 }, timeout: 1.5, missPenalty: 0, distractorChance: 0 },
  },
  hard: {
    label: 'Difícil',
    summary: 'Alvos menores e mais espalhados, que andam devagar e somem. Errar tira pontos. Não atire nos azuis.',
    flick: {
      radius: 0.26,
      area: { x: 7.5, yMin: -1.8, yMax: 4.5 },
      gap: 2.5,
      lifetime: 2.5,
      move: { speed: 1.2, turn: false },
      missPenalty: 25,
      distractors: 1,
    },
    tracking: { radius: 0.34, speed: { min: 4, max: 8 }, turnEvery: { min: 0.2, max: 0.85 }, vy: 2.4 },
    headshot: {
      headR: 0.15,
      yawOffset: { min: 4, max: 20 },
      lifetime: 1.8,
      move: { speed: 1.2, turn: false },
      missPenalty: 25,
    },
    reaction: { radius: 0.26, offset: { min: 2, max: 9 }, timeout: 1.1, missPenalty: 25, distractorChance: 0.25 },
  },
  insane: {
    label: 'Insano',
    summary:
      'Alvos mínimos e longe uns dos outros, rápidos e mudando de direção. Errar custa caro. Não atire nos azuis.',
    flick: {
      radius: 0.18,
      area: { x: 9, yMin: -2, yMax: 5.5 },
      gap: 3.5,
      lifetime: 1.6,
      move: { speed: 2.6, turn: true },
      missPenalty: 50,
      distractors: 2,
    },
    tracking: { radius: 0.25, speed: { min: 5, max: 10 }, turnEvery: { min: 0.15, max: 0.6 }, vy: 3.2 },
    headshot: {
      headR: 0.11,
      yawOffset: { min: 6, max: 28 },
      lifetime: 1.2,
      move: { speed: 2.6, turn: true },
      missPenalty: 50,
    },
    reaction: { radius: 0.18, offset: { min: 3, max: 12 }, timeout: 0.8, missPenalty: 50, distractorChance: 0.35 },
  },
};

export const LEVEL_KEYS = Object.keys(LEVELS);

/** Points lost for hitting a blue target (distractor). */
export const DISTRACTOR_PENALTY = 100;

// Keys used before the code was standardized in English. Browsers still have
// them in saved settings and sessions, so they must keep being recognized.
const LEGACY_LEVEL_KEYS = { facil: 'easy', medio: 'medium', dificil: 'hard', insano: 'insane' };

/** Valid level from a saved value, which may be missing or a legacy key. */
export function levelKey(value) {
  if (Object.hasOwn(LEGACY_LEVEL_KEYS, value)) return LEGACY_LEVEL_KEYS[value];
  return Object.hasOwn(LEVELS, value) ? value : DEFAULT_LEVEL;
}

/** Parameters of a mode at a level. */
export function levelParams(level, modeKey) {
  return LEVELS[levelKey(level)][modeKey];
}
