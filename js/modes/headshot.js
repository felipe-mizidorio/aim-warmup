import * as THREE from 'three';
import { Mode, pct, ms, avg, pointNearAim, signedRand } from './base.js';

// Modo Headshot: bonecos aparecem perto da mira, com a cabeça na altura dos
// olhos, como num jogo de verdade. Só tiro na cabeça elimina. O objetivo é
// treinar microajustes: pequenos movimentos precisos até a cabeça.

const HEAD_R = 0.2;
const BODY_R = 0.38;
const BODY_H = 2.5; // vai até perto do chão (y = -3)
const DIST = { min: 9, max: 16 };
const YAW_OFFSET = { min: 2, max: 14 };   // graus a partir da mira atual
const MAX_YAW = THREE.MathUtils.degToRad(50); // não deixar o boneco sair da sala
const RESPAWN_DELAY = 0.25;               // segundos

export class HeadshotMode extends Mode {
  constructor() {
    super();
    this.name = 'Headshot';
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x8a94a6, roughness: 0.8 });
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0x402000, roughness: 0.5 });
    this.bodyGeo = new THREE.CapsuleGeometry(BODY_R, BODY_H - BODY_R * 2, 4, 12);
    this.headGeo = new THREE.SphereGeometry(HEAD_R, 24, 12);
    this.bodyShots = 0;
    this.killTimes = [];
    this.dummy = null;
    this.respawnIn = 0;
  }

  start(scene, ctx) {
    super.start(scene);
    this.spawn(ctx.camera);
  }

  spawn(camera) {
    if (this.dummy) this.group.remove(this.dummy);
    const dist = THREE.MathUtils.randFloat(DIST.min, DIST.max);
    // Mantém o boneco dentro do ângulo permitido para não sair da sala.
    let offset = signedRand(YAW_OFFSET.min, YAW_OFFSET.max);
    const yaw = camera.rotation.y + THREE.MathUtils.degToRad(offset);
    if (Math.abs(yaw) > MAX_YAW) offset = -offset;
    const p = pointNearAim(camera, dist, offset, 0);
    // A cabeça fica perto da altura dos olhos (y = 0), variando um pouco.
    const headY = THREE.MathUtils.randFloat(-0.15, 0.35);

    const dummy = new THREE.Group();
    const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    body.position.y = headY - HEAD_R - BODY_H / 2 - 0.05;
    const head = new THREE.Mesh(this.headGeo, this.headMat);
    head.position.y = headY;
    head.userData.part = 'head';
    body.userData.part = 'body';
    dummy.add(body, head);
    dummy.position.set(p.x, 0, p.z);
    this.group.add(dummy);
    dummy.updateMatrixWorld(true);

    this.dummy = dummy;
    this.parts = [head, body];
    this.spawnedAt = performance.now();
  }

  update(dt, ctx) {
    if (this.respawnIn > 0) {
      this.respawnIn -= dt;
      if (this.respawnIn <= 0) this.spawn(ctx.camera);
    }
  }

  shoot(raycaster) {
    this.shots++;
    if (!this.dummy || this.respawnIn > 0) return false;
    const hit = raycaster.intersectObjects(this.parts, false)[0];
    if (!hit) return false;
    if (hit.object.userData.part === 'body') { this.bodyShots++; this.lastShot = 'body'; return false; }
    this.hits++;
    this.lastShot = 'head';
    this.killTimes.push(performance.now() - this.spawnedAt);
    this.group.remove(this.dummy);
    this.dummy = null;
    this.respawnIn = RESPAWN_DELAY;
    return true;
  }

  results() {
    return {
      Pontos: this.score,
      'Tiros na cabeça': this.hits,
      'Tiros no corpo': this.bodyShots,
      'Tiros no vazio': this.shots - this.hits - this.bodyShots,
      'Precisão (cabeça)': pct(this.accuracy),
      'Tempo médio até a cabeça': ms(avg(this.killTimes)),
    };
  }

  metrics() {
    return {
      score: this.score, accuracy: this.accuracy, headshots: this.hits,
      bodyShots: this.bodyShots, shots: this.shots, avgKillMs: avg(this.killTimes),
    };
  }
}
