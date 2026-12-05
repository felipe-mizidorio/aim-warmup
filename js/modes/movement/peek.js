import * as THREE from 'three';
import { pct, ms, avg } from '../base.js';
import { MovementMode } from './base.js';
import { ROOMS } from '../../movement/rooms.js';
import { createEnemy, updateEnemy, enemyHitBoxes, playerHead } from '../../movement/enemy.js';
import { lineOfSight } from '../../movement/collision.js';

// Peek e atire (strafe / short peek): atrás de uma parede, um inimigo segura a
// quina do outro lado. Saia, pare, mate e volte. Se ficar exposto tempo demais,
// ele acerta você. Base dos exercícios de wide peek e crouch peek.

const ROUND_LIMIT = 4;   // segundos por inimigo
const GAP = 0.8;         // pausa entre inimigos
const ENEMY_MATERIAL = new THREE.MeshStandardMaterial({ color: 0xd9534f, roughness: 0.6 });
const HEAD_MATERIAL = new THREE.MeshStandardMaterial({ color: 0xf0ad4e, roughness: 0.5 });

export class PeekMode extends MovementMode {
  constructor(variant = 'short', enemyOptions = {}) {
    super();
    this.name = 'Peek e atire';
    this.variant = variant;
    this.enemyOptions = enemyOptions;
    this.room = ROOMS.corner(variant);
    this.boxes = this.room.boxes;
    this.spawn = this.room.spawn;
    this.enemy = null;
    this.enemyMeshes = [];
    this.gap = GAP;
    this.rounds = 0;
    this.cleanKills = 0;
    this.deaths = 0;
    this.killTimes = [];
  }

  start(scene, ctx) {
    super.start(scene, ctx);
    ctx.message('Saia da quina, pare e atire');
  }

  /** O inimigo neste lugar já veria o jogador? (o próximo só aparece com você atrás da parede) */
  playerExposedTo(spot, ctx) {
    const head = playerHead(ctx.player.body, ctx.player.profile);
    return [head, { ...head, y: ctx.player.body.pos.y + 0.1 }].some((p) => lineOfSight(spot.pos, p, this.boxes));
  }

  newEnemy(spot = this.room.newSpot()) {
    this.enemy = createEnemy({ ...spot, ...this.enemyOptions });
    const hb = enemyHitBoxes(this.enemy);
    this.enemyMeshes = [this.addBoxMesh(hb.body, ENEMY_MATERIAL), this.addBoxMesh(hb.head, HEAD_MATERIAL)];
    this.enemyMeshes.forEach((m) => m.updateMatrixWorld(true));
    this.roundTime = 0;
    this.seenAt = null;
  }

  removeEnemy() {
    for (const m of this.enemyMeshes) { this.world.remove(m); m.traverse((o) => o.geometry?.dispose()); }
    this.enemyMeshes = [];
    this.enemy = null;
  }

  endRound(ctx, died) {
    this.rounds++;
    if (died) {
      this.deaths++;
      ctx.flash('Você levou o tiro', 'bad');
      ctx.player.reset();
    }
    this.removeEnemy();
    this.gap = GAP;
  }

  update(dt, ctx) {
    if (!this.enemy) {
      this.gap -= dt;
      if (this.gap > 0) return;
      this.nextSpot ??= this.room.newSpot();
      if (this.playerExposedTo(this.nextSpot, ctx)) { ctx.message('Volte para trás da parede'); return; }
      ctx.message('');
      this.newEnemy(this.nextSpot);
      this.nextSpot = null;
      return;
    }
    this.roundTime += dt;
    const state = updateEnemy(this.enemy, dt, ctx.player.body, ctx.player.profile, this.boxes);
    if (state !== 'idle' && this.seenAt == null) this.seenAt = this.roundTime;
    this.onEnemyState(state, dt, ctx);
    if (!this.enemy) return;
    if (state === 'fired') this.endRound(ctx, true);
    else if (this.roundTime >= ROUND_LIMIT && this.limitRounds) this.endRound(ctx, false);
  }

  get limitRounds() { return true; }
  onEnemyState() {}

  /** Condição extra para o abate valer (ex.: crouch peek exige estar agachado). */
  shotAllowed() { return true; }

  shoot(raycaster, ctx) {
    const info = this.moveShot(ctx);
    if (!this.enemy) return false;
    this.shots++;
    if (!info.accurate || !this.shotAllowed(ctx)) return false;
    if (raycaster.intersectObjects(this.enemyMeshes, false).length === 0) return false;
    this.hits++;
    this.cleanKills++;
    if (this.seenAt != null) this.killTimes.push((this.roundTime - this.seenAt) * 1000);
    ctx.flash('Abate limpo!', 'ok');
    this.endRound(ctx, false);
    return true;
  }

  get score() { return this.cleanKills * 100; }

  results() {
    return {
      'Abates limpos': this.cleanKills,
      'Levou tiro': this.deaths,
      Inimigos: this.rounds,
      'Tempo até o abate': ms(avg(this.killTimes)),
      'Tiros andando': this.movingShots,
      Precisão: pct(this.accuracy),
    };
  }

  metrics() {
    return {
      score: this.score, accuracy: this.accuracy, hits: this.hits, rounds: this.rounds, cleanKills: this.cleanKills,
      deaths: this.deaths, movingShots: this.movingShots, avgTimeToKillMs: avg(this.killTimes),
    };
  }

  dispose(scene) {
    this.removeEnemy();
    super.dispose(scene);
  }
}
