import { normalizeSound, comboSemitones, semitoneFactor, gainFor, SOUND_DEFAULTS, COMBO_SCALE, COMBO_TOP } from '../js/audio.js';

const a = (c, m) => { if (!c) throw new Error('FALHOU: ' + m); if (m) console.log('ok', m); };
const near = (x, y) => Math.abs(x - y) < 1e-9;

// Configurações salvas
a(JSON.stringify(normalizeSound(undefined)) === JSON.stringify(SOUND_DEFAULTS), 'sem configuração usa o padrão');
a(normalizeSound('lixo').volume === SOUND_DEFAULTS.volume, 'configuração estragada usa o padrão');
a(normalizeSound({ volume: 3 }).volume === 1 && normalizeSound({ volume: -1 }).volume === 0, 'volume limitado a 0..1');
a(normalizeSound({ volume: 'abc' }).volume === SOUND_DEFAULTS.volume, 'volume inválido volta ao padrão');
a(normalizeSound({ shot: false }).shot === false && normalizeSound({ shot: false }).hit === true, 'tiro e acerto independentes');
a(normalizeSound({ muted: 'sim' }).muted === false, 'mudo só aceita verdadeiro/falso');

// Combo: sobe pela escala pentatônica; no topo alterna sem repetir
a(comboSemitones(0) === 0 && comboSemitones(1) === 0, 'primeiro acerto no tom base');
a(COMBO_SCALE.every((n, i) => comboSemitones(i + 1) === n), 'acertos seguidos sobem pela escala');
a(COMBO_SCALE.every((n, i) => i === 0 || n > COMBO_SCALE[i - 1]), 'escala sempre sobe');
{
  let prev = comboSemitones(COMBO_SCALE.length);
  let distinct = new Set();
  for (let k = 1; k <= 200; k++) {
    const n = comboSemitones(COMBO_SCALE.length + k, prev);
    a(COMBO_TOP.includes(n) && n !== prev, k === 1 ? 'no topo usa só as notas altas e nunca repete a anterior' : null);
    distinct.add(n); prev = n;
  }
  a(distinct.size === COMBO_TOP.length, 'no topo varia entre todas as notas altas');
}
a(comboSemitones(50, 12, () => 0.999) !== 12, 'sorteio no limite não repete');
a(Math.abs(semitoneFactor(12) - 2) < 1e-9, 'doze semitons = uma oitava');

// Volume
a(gainFor(0) === 0 && gainFor(1) === 1 && near(gainFor(0.5), 0.25), 'curva de volume');
