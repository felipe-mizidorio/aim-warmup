import * as THREE from 'three';
import { Mode, pct, ms, avg, pointNearAim, signedRand } from './base.js';

// Modo Reação: espere com a mira parada. Depois de um tempo aleatório, um alvo
// aparece perto da mira; atire o mais rápido possível. Atirar antes do alvo
// aparecer conta como "cedo demais" e reinicia a espera.

const RADIUS = 0.35;
const DIST = 12;
const WAIT = { min: 0.8, max: 2.6 };    // segundos de espera antes do alvo
const OFFSET = { min: 1, max: 6 };      // graus a partir da mira
const TIMEOUT = 1.5;                    // segundos até o alvo sumir sozinho

export class ReactionMode extends Mode {
  constructor() {
    super();
    this.name = 'Reação';
    this.target = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, 32, 16),
      new THREE.MeshStandardMaterial({ color: 0xffe14d, emissive: 0x605000, roughness: 0.4 }),
    );
    this.reactionTimes = [];
    this.early = 0;
    this.timeouts = 0;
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
    const p = pointNearAim(ctx.camera, DIST, signedRand(OFFSET.min, OFFSET.max), signedRand(0, OFFSET.max / 2));
    this.target.position.copy(p);
    this.target.updateMatrixWorld();
    this.target.visible = true;
    this.shownAt = performance.now();
    this.visibleLeft = TIMEOUT;
    ctx.message('');
  }

  update(dt, ctx) {
    if (this.target.visible) {
      this.visibleLeft -= dt;
      if (this.visibleLeft <= 0) { this.timeouts++; this.wait(ctx); }
    } else {
      this.waitLeft -= dt;
      if (this.waitLeft <= 0) this.show(ctx);
    }
  }

  shoot(raycaster, ctx) {
    if (!this.target.visible) {
      this.early++;
      this.lastShot = 'early';
      ctx.message('Cedo demais!');
      this.waitLeft = THREE.MathUtils.randFloat(WAIT.min, WAIT.max);
      return false;
    }
    this.shots++;
    if (raycaster.intersectObject(this.target, false).length === 0) return false;
    this.hits++;
    this.reactionTimes.push(performance.now() - this.shownAt);
    this.wait(ctx);
    return true;
  }

  get score() {
    // Mais pontos para reações mais rápidas: 300 ms ≈ 100 pontos.
    return Math.round(this.reactionTimes.reduce((s, t) => s + Math.min(200, 30000 / Math.max(t, 100)), 0));
  }

  results() {
    const best = this.reactionTimes.length ? Math.min(...this.reactionTimes) : null;
    return {
      Pontos: this.score,
      Acertos: this.hits,
      'Tempo de reação médio': ms(avg(this.reactionTimes)),
      'Melhor tempo': ms(best),
      Precisão: pct(this.accuracy),
      'Cedo demais': this.early,
      'Alvos perdidos': this.timeouts,
    };
  }

  metrics() {
    return {
      score: this.score, accuracy: this.accuracy, hits: this.hits, avgReactionMs: avg(this.reactionTimes),
      bestReactionMs: this.reactionTimes.length ? Math.min(...this.reactionTimes) : null,
      early: this.early, timeouts: this.timeouts,
    };
  }

  dispose(scene) {
    super.dispose(scene);
  }
}
