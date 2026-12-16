// Sons do jogo, todos sintetizados na hora com a Web Audio API (o sistema de
// áudio do navegador). Não há arquivos de áudio: cada som é um oscilador ou um
// pouco de ruído com um envelope curto, o que deixa a latência baixa.
//
// O navegador só libera o áudio depois de um clique do jogador, então o
// AudioContext é criado em unlock(), chamado no clique em "Começar".

export const SOUND_DEFAULTS = { volume: 0.6, muted: false, shot: true, hit: true };

/** Corrige configurações salvas (valores ausentes ou estragados voltam ao padrão). */
export function normalizeSound(saved) {
  const s = { ...SOUND_DEFAULTS, ...(saved && typeof saved === 'object' ? saved : {}) };
  const v = Number(s.volume);
  s.volume = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : SOUND_DEFAULTS.volume;
  for (const k of ['muted', 'shot', 'hit']) s[k] = typeof s[k] === 'boolean' ? s[k] : SOUND_DEFAULTS[k];
  return s;
}

// Combo: o tom sobe pelas notas de uma escala pentatônica (soa como melodia,
// não como uma sirene). Depois do topo, alterna entre as notas mais altas sem
// repetir a anterior, e a cada COMBO_MILESTONE acertos seguidos toca um acorde.
export const COMBO_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19]; // semitons acima do tom base
export const COMBO_TOP = [12, 14, 16, 19];
export const COMBO_MILESTONE = 10;

/** Semitons do acerto número `streak` do combo. `prev` evita repetir a mesma nota no topo. */
export function comboSemitones(streak, prev = null, rnd = Math.random) {
  const i = Math.max(0, streak - 1);
  if (i < COMBO_SCALE.length) return COMBO_SCALE[i];
  const options = COMBO_TOP.filter((n) => n !== prev);
  return options[Math.floor(rnd() * options.length) % options.length];
}

export const semitoneFactor = (n) => 2 ** (n / 12);

/** Ganho real a partir do volume do controle (curva quadrática, mais natural ao ouvido). */
export const gainFor = (volume) => volume * volume;

export class Sound {
  constructor(settings) {
    this.settings = normalizeSound(settings);
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.lastCombo = null; // última nota do combo (para não repetir no topo)
    this.played = []; // nomes dos últimos sons (usado nos testes automatizados)
  }

  /** Cria (ou retoma) o áudio. Precisa ser chamado dentro de um clique. */
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoise();
      this.applyVolume();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  set(changes) {
    this.settings = normalizeSound({ ...this.settings, ...changes });
    this.applyVolume();
  }

  applyVolume() {
    if (!this.master) return;
    const g = this.settings.muted ? 0 : gainFor(this.settings.volume);
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.01);
  }

  /** Pode tocar agora? `group` é 'shot', 'hit' ou null (sons sempre ligados). */
  canPlay(name, group) {
    if (this.settings.muted || this.settings.volume === 0) return false;
    if (group && !this.settings[group]) return false;
    this.played.push(name);
    if (this.played.length > 50) this.played.shift();
    return Boolean(this.ctx);
  }

  makeNoise() {
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ---------- Peças básicas ----------

  /** Um tom com ataque rápido e queda exponencial. */
  tone({ freq, endFreq = freq, type = 'sine', gain = 0.3, attack = 0.003, decay = 0.1, at = 0 }) {
    const t = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + decay);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    osc.connect(env).connect(this.master);
    osc.start(t);
    osc.stop(t + attack + decay + 0.02);
  }

  /** Ruído filtrado, para o estalo do tiro. */
  burst({ freq, q = 1, gain = 0.3, decay = 0.06, type = 'bandpass' }) {
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t);
    src.stop(t + decay + 0.02);
  }

  // ---------- Sons do jogo ----------

  /** Tiro: estalo curto de ruído com um "soco" grave por baixo. Discreto, para não cansar. */
  shot() {
    if (!this.canPlay('shot', 'shot')) return;
    this.burst({ freq: 1800, q: 0.7, gain: 0.22, decay: 0.05 });
    this.tone({ freq: 140, endFreq: 60, type: 'sine', gain: 0.25, decay: 0.07 });
  }

  /** Fator de frequência do acerto atual do combo. */
  comboFactor(streak) {
    const n = comboSemitones(streak, this.lastCombo);
    this.lastCombo = n;
    return semitoneFactor(n);
  }

  /** Acerto: "tick" agudo. O tom sobe pela escala a cada acerto seguido (combo). */
  hit(streak = 1) {
    if (!this.canPlay('hit', 'hit')) return;
    const f = 880 * this.comboFactor(streak);
    this.tone({ freq: f, type: 'triangle', gain: 0.32, decay: 0.07 });
    this.tone({ freq: f * 2, type: 'sine', gain: 0.06, decay: 0.04 });
    this.milestone(streak);
  }

  /**
   * Headshot: "dong" de sino, mais grave e mais longo que o tick do acerto,
   * para ser diferente sem ferir o ouvido. Só ondas suaves (seno e triângulo)
   * e nada acima de ~4 kHz, mesmo no combo máximo.
   */
  headshot(streak = 1) {
    if (!this.canPlay('headshot', 'hit')) return;
    const f = 660 * this.comboFactor(streak);
    this.tone({ freq: f, type: 'triangle', gain: 0.26, attack: 0.004, decay: 0.22 });
    this.tone({ freq: f * 1.5, type: 'sine', gain: 0.1, attack: 0.004, decay: 0.26 });
    this.tone({ freq: f * 2, type: 'sine', gain: 0.04, decay: 0.12 });
    this.milestone(streak);
  }

  /** Marco do combo (10, 20, 30… acertos seguidos): acorde de Lá maior (o tom do combo), em arpejo rápido. */
  milestone(streak) {
    if (streak <= 0 || streak % COMBO_MILESTONE !== 0) return;
    this.played.push('milestone');
    if (!this.ctx) return;
    [1, 1.26, 1.5, 2].forEach((k, i) =>
      this.tone({ freq: 440 * k, type: 'triangle', gain: 0.12, decay: 0.3, at: 0.06 + i * 0.035 }));
  }

  /** Tiro no corpo (modo Headshot): baque abafado, não conta como acerto. */
  body() {
    if (!this.canPlay('body', 'hit')) return;
    this.tone({ freq: 320, endFreq: 200, type: 'triangle', gain: 0.22, decay: 0.08 });
  }

  /** Erro: som grave e curto, bem discreto. */
  miss() {
    if (!this.canPlay('miss', 'hit')) return;
    this.tone({ freq: 180, endFreq: 110, type: 'sine', gain: 0.12, decay: 0.08 });
  }

  /** Atirou antes da hora (modo Reação): zumbido curto. */
  early() {
    if (!this.canPlay('early', 'hit')) return;
    this.tone({ freq: 130, type: 'sawtooth', gain: 0.08, decay: 0.16 });
    this.tone({ freq: 138, type: 'sawtooth', gain: 0.06, decay: 0.16 });
  }

  /** Bipe da contagem regressiva; `go` é o bipe final, mais agudo. */
  beep(go = false) {
    if (!this.canPlay(go ? 'go' : 'beep', null)) return;
    if (go) this.tone({ freq: 1320, type: 'sine', gain: 0.3, decay: 0.25 });
    else this.tone({ freq: 660, type: 'sine', gain: 0.25, decay: 0.1 });
  }

  /** Fim da partida: arpejo subindo (dó, mi, sol, dó). */
  end() {
    if (!this.canPlay('end', null)) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) =>
      this.tone({ freq, type: 'triangle', gain: 0.25, decay: i === 3 ? 0.5 : 0.14, at: i * 0.1 }));
  }
}
