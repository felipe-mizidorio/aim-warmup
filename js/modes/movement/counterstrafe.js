import * as THREE from 'three';
import { pct, ms, avg, pointNearAim, signedRand } from '../base.js';
import { MovementMode } from './base.js';
import { box } from '../../movement/collision.js';
import { horizontalSpeed } from '../../movement/physics.js';

// Counter-strafe: corra de um lado para o outro (A/D) num corredor. Com você em
// velocidade alta, um alvo aparece à frente. Pare (aperte a tecla oposta) e atire.
// O tiro só vale parado; o jogo mostra a velocidade no momento do tiro.

const RADIUS = 0.35;
const DIST = 10;
const FAST_FOR = [0.15, 0.9]; // segundos em velocidade alta antes do alvo aparecer (sorteado: não dá para prever)
const FAST_FRACTION = 0.9;
const TIMEOUT = 1.5;
const COOLDOWN = 0.5;

export class CounterStrafeMode extends MovementMode {
  constructor() {
    super();
    this.name = 'Counter-strafe';
    // Corredor de 16 m × 4 m ao longo de x, aberto para a frente (-z).
    this.boxes = [box(-8.5, 0, 1, 5, 2.5), box(8.5, 0, 1, 5, 2.5), box(0, 2.5, 18, 1, 2.5)];
    this.target = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS, 32, 16),
      new THREE.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0x551010, roughness: 0.4 }),
    );
    this.t = 0;
    this.fastFor = 0;
    this.fastNeeded = this.randomDelay();
    this.cooldown = COOLDOWN;
    this.stopAt = null;
    this.accurateShots = 0;
    this.stopToShot = [];
    this.timeouts = 0;
  }

  start(scene, ctx) {
    super.start(scene, ctx);
    this.target.visible = false;
    this.group.add(this.target);
    ctx.message('Corra com A/D e pare para atirar');
  }

  update(dt, ctx) {
    this.t += dt;
    const p = ctx.player;
    const speed = horizontalSpeed(p.body);
    if (this.target.visible) {
      if (this.stopAt == null && speed <= p.profile.accurateSpeed) this.stopAt = this.t;
      this.visibleLeft -= dt;
      if (this.visibleLeft <= 0) { this.timeouts++; this.hide(); }
      return;
    }
    this.cooldown -= dt;
    this.fastFor = speed >= FAST_FRACTION * p.profile.runSpeed ? this.fastFor + dt : 0;
    if (this.fastFor >= this.fastNeeded && this.cooldown <= 0) this.show(ctx);
  }

  show(ctx) {
    this.target.position.copy(pointNearAim(ctx.camera, DIST, signedRand(0, 6), signedRand(0, 2)));
    this.target.updateMatrixWorld();
    this.target.visible = true;
    this.visibleLeft = TIMEOUT;
    this.stopAt = null;
    ctx.message('');
  }

  randomDelay() { return FAST_FOR[0] + Math.random() * (FAST_FOR[1] - FAST_FOR[0]); }

  hide() {
    this.target.visible = false;
    this.cooldown = COOLDOWN;
    this.fastFor = 0;
    this.fastNeeded = this.randomDelay();
  }

  shoot(raycaster, ctx) {
    this.unit = ctx.player;
    const info = this.moveShot(ctx);
    if (!this.target.visible) return false; // tiro sem alvo: só mostra a velocidade
    this.shots++;
    if (!info.accurate) return false;
    this.accurateShots++;
    if (this.stopAt != null) this.stopToShot.push((this.t - this.stopAt) * 1000);
    if (raycaster.intersectObject(this.target, false).length === 0) return false;
    this.hits++;
    ctx.flash('Parado!', 'ok');
    this.hide();
    return true;
  }

  get accuratePct() { return this.shots ? this.accurateShots / this.shots : null; }

  results() {
    return {
      'Tiros parados': pct(this.accuratePct),
      Acertos: this.hits,
      'Parada até o tiro': ms(avg(this.stopToShot)),
      'Velocidade média no tiro': this.shotSpeeds.length && this.unit ? this.unit.formatSpeed(avg(this.shotSpeeds)) : '–',
      'Tiros andando': this.movingShots,
      'Alvos perdidos': this.timeouts,
    };
  }

  metrics() {
    return {
      score: this.score, shots: this.shots, accurateShots: this.accurateShots, hits: this.hits,
      accuratePct: this.accuratePct, avgStopToShotMs: avg(this.stopToShot), avgShotSpeed: avg(this.shotSpeeds),
      movingShots: this.movingShots, timeouts: this.timeouts,
    };
  }
}
