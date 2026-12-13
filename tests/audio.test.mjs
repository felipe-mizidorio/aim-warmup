import { normalizeSound, comboFactor, gainFor, SOUND_DEFAULTS, COMBO_MAX_STEPS } from '../js/audio.js';

const a = (c, m) => { if (!c) throw new Error('FALHOU: ' + m); console.log('ok', m); };
const near = (x, y) => Math.abs(x - y) < 1e-9;

// Configurações salvas
a(JSON.stringify(normalizeSound(undefined)) === JSON.stringify(SOUND_DEFAULTS), 'sem configuração usa o padrão');
a(normalizeSound('lixo').volume === SOUND_DEFAULTS.volume, 'configuração estragada usa o padrão');
a(normalizeSound({ volume: 3 }).volume === 1 && normalizeSound({ volume: -1 }).volume === 0, 'volume limitado a 0..1');
a(normalizeSound({ volume: 'abc' }).volume === SOUND_DEFAULTS.volume, 'volume inválido volta ao padrão');
a(normalizeSound({ shot: false }).shot === false && normalizeSound({ shot: false }).hit === true, 'tiro e acerto independentes');
a(normalizeSound({ muted: 'sim' }).muted === false, 'mudo só aceita verdadeiro/falso');

// Combo: um semitom por acerto seguido, até uma oitava
a(near(comboFactor(0), 1) && near(comboFactor(1), 1), 'primeiro acerto no tom base');
a(near(comboFactor(2), 2 ** (1 / 12)), 'segundo acerto um semitom acima');
a(comboFactor(5) > comboFactor(4), 'tom sobe com o combo');
a(near(comboFactor(COMBO_MAX_STEPS + 1), 2) && near(comboFactor(100), 2), 'combo para de subir em uma oitava');

// Volume
a(gainFor(0) === 0 && gainFor(1) === 1 && near(gainFor(0.5), 0.25), 'curva de volume');
