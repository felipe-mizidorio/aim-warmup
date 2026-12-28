import * as THREE from 'three';
import { Mode, pct, ms, avg, pointNearAim, signedRand } from './base.js';

// Headshot mode: dummies appear near the crosshair with their head at eye level,
// as in a real match. Only headshots eliminate. The goal is to train
// micro-adjustments: small, precise movements to the head.
//
// Depending on the level (js/difficulty.js): smaller head, dummy farther from the
// crosshair, strafing and disappearing if you take too long; other shots cost points.

const BODY_R = 0.38;
const BODY_H = 2.5; // reaches close to the floor (y = -3)
const DIST = { min: 9, max: 16 };
const MAX_YAW = THREE.MathUtils.degToRad(50); // keeps the dummy inside the room
const RESPAWN_DELAY = 0.25; // seconds

export class HeadshotMode extends Mode {
  constructor(cfg) {
    super(cfg);
    this.name = 'Headshot';
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x8a94a6, roughness: 0.8 });
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0x402000, roughness: 0.5 });
    this.bodyGeo = new THREE.CapsuleGeometry(BODY_R, BODY_H - BODY_R * 2, 4, 12);
    this.headGeo = new THREE.SphereGeometry(cfg.headR, 24, 12);
    this.bodyShots = 0;
    this.killTimes = [];
    this.expired = 0;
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
    // Keep the dummy within the allowed angle so it does not leave the room.
    let offset = signedRand(this.cfg.yawOffset.min, this.cfg.yawOffset.max);
    const yaw = camera.rotation.y + THREE.MathUtils.degToRad(offset);
    if (Math.abs(yaw) > MAX_YAW) offset = -offset;
    const p = pointNearAim(camera, dist, offset, 0);
    // The head stays close to eye level (y = 0), with some variation.
    const headY = THREE.MathUtils.randFloat(-0.15, 0.35);

    const dummy = new THREE.Group();
    const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    body.position.y = headY - this.cfg.headR - BODY_H / 2 - 0.05;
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
    this.age = 0;
    if (this.cfg.move) {
      // Strafes relative to the player (perpendicular to the line of sight).
      const side = new THREE.Vector3(p.z - camera.position.z, 0, -(p.x - camera.position.x)).normalize();
      this.vel = side.multiplyScalar(this.cfg.move.speed * (Math.random() < 0.5 ? -1 : 1));
      this.turnIn = THREE.MathUtils.randFloat(0.35, 1.0);
    }
  }

  update(dt, ctx) {
    if (this.respawnIn > 0) {
      this.respawnIn -= dt;
      if (this.respawnIn <= 0) this.spawn(ctx.camera);
      return;
    }
    if (!this.dummy) return;
    this.age += dt;
    if (this.cfg.lifetime && this.age >= this.cfg.lifetime) {
      // Took too long: the dummy disappears and counts as expired.
      this.expired++;
      this.group.remove(this.dummy);
      this.dummy = null;
      this.respawnIn = RESPAWN_DELAY;
      return;
    }
    if (this.cfg.move) {
      if (this.cfg.move.turn) {
        this.turnIn -= dt;
        if (this.turnIn <= 0) {
          this.vel.negate();
          this.turnIn = THREE.MathUtils.randFloat(0.35, 1.0);
        }
      }
      const pos = this.dummy.position;
      const cam = ctx.camera.position;
      const yawOf = (x, z) => Math.abs(Math.atan2(-(x - cam.x), -(z - cam.z)));
      const nx = pos.x + this.vel.x * dt,
        nz = pos.z + this.vel.z * dt;
      // Keep it inside the room: past the maximum angle, turn back.
      if (yawOf(nx, nz) > MAX_YAW && yawOf(nx, nz) > yawOf(pos.x, pos.z)) this.vel.negate();
      else pos.set(nx, pos.y, nz);
      this.dummy.updateMatrixWorld(true);
    }
  }

  shoot(raycaster) {
    this.shots++;
    if (!this.dummy || this.respawnIn > 0) return false;
    const hit = raycaster.intersectObjects(this.parts, false)[0];
    if (!hit) {
      this.penalty += this.cfg.missPenalty;
      return false;
    }
    if (hit.object.userData.part === 'body') {
      this.bodyShots++;
      this.penalty += this.cfg.missPenalty;
      this.lastShot = 'body';
      return false;
    }
    this.hits++;
    this.lastShot = 'head';
    this.killTimes.push(performance.now() - this.spawnedAt);
    this.group.remove(this.dummy);
    this.dummy = null;
    this.respawnIn = RESPAWN_DELAY;
    return true;
  }

  results() {
    const out = {
      Pontos: this.score,
      'Tiros na cabeça': this.hits,
      'Tiros no corpo': this.bodyShots,
      'Tiros no vazio': this.shots - this.hits - this.bodyShots,
      'Precisão (cabeça)': pct(this.accuracy),
      'Tempo médio até a cabeça': ms(avg(this.killTimes)),
    };
    if (this.cfg.lifetime) out['Bonecos que sumiram'] = this.expired;
    if (this.penalty) out['Pontos perdidos'] = `−${this.penalty}`;
    return out;
  }

  metrics() {
    return {
      score: this.score,
      accuracy: this.accuracy,
      headshots: this.hits,
      bodyShots: this.bodyShots,
      shots: this.shots,
      avgKillMs: avg(this.killTimes),
      expired: this.expired,
      penalty: this.penalty,
    };
  }
}
