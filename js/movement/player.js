import { createBody, applyMovement, horizontalSpeed, isAccurate } from './physics.js';
import { moveAndCollide } from './collision.js';

// Jogador: física em passo fixo (1/128 s, como o tick do CS2), independente do FPS.

export const STEP = 1 / 128;
const MAX_FRAME = 0.25; // quadro travado (aba em segundo plano) não vira um salto enorme
const U = 0.0254;

export class Player {
  constructor(profile, boxes, spawn = { x: 0, z: 0, yaw: 0 }) {
    this.profile = profile;
    this.boxes = boxes;
    this.spawn = spawn;
    this.body = createBody(spawn.x, 0, spawn.z);
    this.acc = 0;
  }

  reset(spawn = this.spawn) {
    this.body = createBody(spawn.x, 0, spawn.z);
    this.acc = 0;
  }

  update(frameDt, input) {
    this.acc += Math.min(frameDt, MAX_FRAME);
    while (this.acc >= STEP - 1e-12) {
      applyMovement(this.body, input, this.profile, STEP);
      moveAndCollide(this.body, this.profile, STEP, this.boxes);
      this.acc -= STEP;
    }
  }

  get eyePosition() {
    const p = this.profile, b = this.body;
    return { x: b.pos.x, y: b.pos.y + p.eyeStand + (p.eyeCrouch - p.eyeStand) * b.crouch, z: b.pos.z };
  }

  /** Velocidade na unidade que o jogador conhece (u/s no CS2, m/s no Valorant) e se o tiro seria preciso. */
  shotInfo() {
    const s = horizontalSpeed(this.body);
    return { speed: this.profile.id === 'cs2' ? s / U : s, accurate: isAccurate(this.body, this.profile) };
  }

  get speedUnit() { return this.profile.id === 'cs2' ? 'u/s' : 'm/s'; }
}
