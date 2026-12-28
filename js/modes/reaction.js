import * as THREE from 'three';
import { Mode, pct, ms, avg, pointNearAim, signedRand, DISTRACTOR_COLOR, DISTRACTOR_EMISSIVE } from './base.js';
import { DISTRACTOR_PENALTY } from '../difficulty.js';

// Reaction mode: wait with a steady crosshair. After a random time, a target
// appears near the crosshair; shoot it as fast as possible. Firing before it
// appears counts as "too early" and restarts the wait.
//
// Depending on the level (js/difficulty.js): the target is smaller, farther from the
// crosshair and disappears faster; misses cost points; sometimes a blue target
// appears, which must be ignored (shooting it costs points).

const DIST = 12;
const WAIT = { min: 0.8, max: 2.6 }; // seconds to wait before the target
const COLOR = 0xffe14d,
  EMISSIVE = 0x605000;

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
        // Letting the blue one go is right; letting the yellow one go is a lost target.
        if (this.isDistractor) this.distractorsIgnored++;
        else this.timeouts++;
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
      // Shot at the blue one (even if it missed): the player should have held fire.
      this.distractorHits++;
      this.penalty += DISTRACTOR_PENALTY;
      this.wait(ctx);
      ctx.message('Esse não!');
      this.noteLeft = 0.6; // then back to the "wait" message
      return false;
    }
    this.shots++;
    if (raycaster.intersectObject(this.target, false).length === 0) {
      this.penalty += this.cfg.missPenalty;
      return false;
    }
    this.hits++;
    this.reactionTimes.push(performance.now() - this.shownAt);
    this.wait(ctx);
    return true;
  }

  get score() {
    // Faster reactions score more: 300 ms ≈ 100 points.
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
      score: this.score,
      accuracy: this.accuracy,
      hits: this.hits,
      avgReactionMs: avg(this.reactionTimes),
      bestReactionMs: this.reactionTimes.length ? Math.min(...this.reactionTimes) : null,
      early: this.early,
      timeouts: this.timeouts,
      distractorHits: this.distractorHits,
      distractorsIgnored: this.distractorsIgnored,
      penalty: this.penalty,
    };
  }

  dispose(scene) {
    super.dispose(scene);
  }
}
