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
    this.prev = { ...this.body.pos };
    this.acc = 0;
  }

  reset(spawn = this.spawn) {
    this.body = createBody(spawn.x, 0, spawn.z);
    this.prev = { ...this.body.pos };
    this.acc = 0;
  }

  update(frameDt, input) {
    this.acc += Math.min(frameDt, MAX_FRAME);
    while (this.acc >= STEP - 1e-12) {
      this.prev = { ...this.body.pos };
      applyMovement(this.body, input, this.profile, STEP);
      moveAndCollide(this.body, this.profile, STEP, this.boxes);
      this.acc -= STEP;
    }
  }

  get eyePosition() {
    const p = this.profile, b = this.body;
    return { x: b.pos.x, y: b.pos.y + p.eyeStand + (p.eyeCrouch - p.eyeStand) * b.crouch, z: b.pos.z };
  }

  /** Olhos para a câmera: mistura o passo anterior e o atual (sem tremer em telas de 144/240 Hz). */
  get renderEye() {
    const t = Math.min(this.acc / STEP, 1), b = this.body.pos, p = this.prev;
    const eye = this.eyePosition;
    return { x: p.x + (b.x - p.x) * t, y: eye.y - b.y + p.y + (b.y - p.y) * t, z: p.z + (b.z - p.z) * t };
  }

  /** Texto da velocidade: u/s inteiros no CS2, m/s com uma casa no Valorant (limite de precisão 1,485 m/s). */
  formatSpeed(v) {
    return this.profile.id === 'cs2' ? `${Math.round(v)} u/s` : `${v.toFixed(1)} m/s`;
  }

  /** Velocidade na unidade que o jogador conhece (u/s no CS2, m/s no Valorant) e se o tiro seria preciso. */
  shotInfo() {
    const s = horizontalSpeed(this.body);
    return { speed: this.profile.id === 'cs2' ? s / U : s, accurate: isAccurate(this.body, this.profile) };
  }

  get speedUnit() { return this.profile.id === 'cs2' ? 'u/s' : 'm/s'; }
}
