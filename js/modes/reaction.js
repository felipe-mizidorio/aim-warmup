import * as THREE from 'three';
import { Mode, pct, ms, avg, pointNearAim, signedRand, DISTRACTOR_COLOR, DISTRACTOR_EMISSIVE } from './base.js';
import { DISTRACTOR_PENALTY } from '../difficulty.js';

// Modo Reação: espere com a mira parada. Depois de um tempo aleatório, um alvo
// aparece perto da mira; atire o mais rápido possível. Atirar antes do alvo
// aparecer conta como "cedo demais" e reinicia a espera.
//
// Conforme o nível (js/difficulty.js): alvo menor, mais longe da mira e que
// some mais rápido; erros tiram pontos; às vezes aparece um alvo azul, que
// deve ser ignorado (atirar nele custa pontos).

const DIST = 12;
const WAIT = { min: 0.8, max: 2.6 };    // segundos de espera antes do alvo
const COLOR = 0xffe14d, EMISSIVE = 0x605000;

export class ReactionMode extends Mode {
  constructor(cfg) {
    super(cfg);
    this.name = 'Reação';
    this.target = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.radius, 32, 16),
      new THREE.MeshStandardMaterial({ color: COLOR, emissive: EMISSIVE, roughness: 0.4 }),
    );
    this.reactionTimes = [];
    this.early = 0;
    this.timeouts = 0;
    this.distractorHits = 0;
    this.distractorsIgnored = 0;
    this.isDistractor = false;
  }

  start(scene, ctx) {
    super.start(scene);
    this.group.add(this.target);
    this.wait(ctx);
  }

  wait(ctx) {
    this.target.visible = false;
    this.waitLeft = THREE.MathUtils.randFloat(WAIT.min, WAIT.max);
    ctx.message('Espere o alvo…');
  }

  show(ctx) {
    this.noteLeft = 0;
    const { offset } = this.cfg;
    const p = pointNearAim(ctx.camera, DIST, signedRand(offset.min, offset.max), signedRand(0, offset.max / 2));
    this.target.position.copy(p);
    this.target.updateMatrixWorld();
    this.isDistractor = Math.random() < this.cfg.distractorChance;
    const mat = this.target.material;
    mat.color.setHex(this.isDistractor ? DISTRACTOR_COLOR : COLOR);
    mat.emissive.setHex(this.isDistractor ? DISTRACTOR_EMISSIVE : EMISSIVE);
    this.target.visible = true;
    this.shownAt = performance.now();
    this.visibleLeft = this.cfg.timeout;
    ctx.message('');
  }

  update(dt, ctx) {
    if (this.target.visible) {
      this.visibleLeft -= dt;
      if (this.visibleLeft <= 0) {
        // Deixar o azul passar é o certo; deixar o amarelo passar é alvo perdido.
        if (this.isDistractor) this.distractorsIgnored++; else this.timeouts++;
        this.wait(ctx);
      }
    } else {
      if (this.noteLeft > 0) {
        this.noteLeft -= dt;
        if (this.noteLeft <= 0) ctx.message('Espere o alvo…');
      }
      this.waitLeft -= dt;
      if (this.waitLeft <= 0) this.show(ctx);
    }
  }

  shoot(raycaster, ctx) {
    if (!this.target.visible) {
      this.early++;
      this.lastShot = 'early';
      this.penalty += this.cfg.missPenalty;
      ctx.message('Cedo demais!');
      this.waitLeft = THREE.MathUtils.randFloat(WAIT.min, WAIT.max);
      return false;
    }
    if (this.isDistractor) {
      // Atirou no azul (mesmo errando o alvo): era para não atirar.
      this.distractorHits++;
      this.penalty += DISTRACTOR_PENALTY;
      this.wait(ctx);
      ctx.message('Esse não!');
      this.noteLeft = 0.6; // depois volta para "Espere o alvo…"
      return false;
    }
    this.shots++;
    if (raycaster.intersectObject(this.target, false).length === 0) { this.penalty += this.cfg.missPenalty; return false; }
    this.hits++;
    this.reactionTimes.push(performance.now() - this.shownAt);
    this.wait(ctx);
    return true;
  }

  get score() {
    // Mais pontos para reações mais rápidas: 300 ms ≈ 100 pontos.
    const points = this.reactionTimes.reduce((s, t) => s + Math.min(200, 30000 / Math.max(t, 100)), 0);
    return Math.max(0, Math.round(points - this.penalty));
  }

  results() {
    const best = this.reactionTimes.length ? Math.min(...this.reactionTimes) : null;
    const out = {
      Pontos: this.score,
      Acertos: this.hits,
      'Tempo de reação médio': ms(avg(this.reactionTimes)),
      'Melhor tempo': ms(best),
      Precisão: pct(this.accuracy),
      'Cedo demais': this.early,
      'Alvos perdidos': this.timeouts,
    };
    if (this.cfg.distractorChance) {
      out['Azuis ignorados'] = this.distractorsIgnored;
      out['Tiros nos azuis'] = this.distractorHits;
    }
    if (this.penalty) out['Pontos perdidos'] = `−${this.penalty}`;
    return out;
  }

  metrics() {
    return {
      score: this.score, accuracy: this.accuracy, hits: this.hits, avgReactionMs: avg(this.reactionTimes),
      bestReactionMs: this.reactionTimes.length ? Math.min(...this.reactionTimes) : null,
      early: this.early, timeouts: this.timeouts,
      distractorHits: this.distractorHits, distractorsIgnored: this.distractorsIgnored, penalty: this.penalty,
    };
  }

  dispose(scene) {
    super.dispose(scene);
  }
}
