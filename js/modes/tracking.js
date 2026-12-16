import * as THREE from 'three';
import { Mode, pct } from './base.js';

// Modo Tracking: um alvo se move de um lado para o outro (como um inimigo
// fazendo "strafe") e muda de direção em momentos aleatórios. Não precisa
// clicar: o jogo mede a fração do tempo em que a mira fica em cima do alvo.
//
// O nível (js/difficulty.js) define o tamanho do alvo, a velocidade
// (unidades/s), de quanto em quanto tempo ele muda de direção e quanto sobe e desce.

const WALL_Z = -12;
const AREA = { xMin: -7, xMax: 7, yMin: -1, yMax: 3 };

const COLOR_OFF = 0xff4d4d;
const COLOR_ON = 0x2ee67a;

export class TrackingMode extends Mode {
  constructor(cfg) {
    super(cfg);
    this.name = 'Tracking';
    this.material = new THREE.MeshStandardMaterial({ color: COLOR_OFF, emissive: 0x331010, roughness: 0.4 });
    this.target = new THREE.Mesh(new THREE.SphereGeometry(cfg.radius, 32, 16), this.material);
    this.onTime = 0;
    this.totalTime = 0;
  }

  start(scene) {
    super.start(scene);
    this.target.position.set(0, 0.6, WALL_Z);
    this.group.add(this.target);
    this.vx = 0; this.vy = 0;
    this.newDirection();
  }

  newDirection() {
    const { speed: s, turnEvery, vy } = this.cfg;
    const speed = THREE.MathUtils.randFloat(s.min, s.max);
    const dir = this.vx > 0 ? -1 : this.vx < 0 ? 1 : (Math.random() < 0.5 ? -1 : 1);
    // Na maior parte das vezes inverte o lado; às vezes mantém, para não ficar previsível.
    const sign = Math.random() < 0.75 ? dir : -dir;
    this.vx = sign * speed;
    this.vy = THREE.MathUtils.randFloatSpread(vy);
    this.turnIn = THREE.MathUtils.randFloat(turnEvery.min, turnEvery.max);
  }

  update(dt, ctx) {
    this.turnIn -= dt;
    if (this.turnIn <= 0) this.newDirection();
    const p = this.target.position;
    p.x += this.vx * dt;
    p.y += this.vy * dt;
    if (p.x < AREA.xMin || p.x > AREA.xMax) { p.x = THREE.MathUtils.clamp(p.x, AREA.xMin, AREA.xMax); this.vx *= -1; }
    if (p.y < AREA.yMin || p.y > AREA.yMax) { p.y = THREE.MathUtils.clamp(p.y, AREA.yMin, AREA.yMax); this.vy *= -1; }
    this.target.updateMatrixWorld();

    const on = ctx.aimRay().intersectObject(this.target, false).length > 0;
    this.material.color.setHex(on ? COLOR_ON : COLOR_OFF);
    this.totalTime += dt;
    if (on) this.onTime += dt;
  }

  shoot() { this.lastShot = 'none'; return false; } // tracking não depende de clique (e não faz som)

  get score() { return Math.round(this.onTime * 100); }
  get accuracy() { return this.totalTime ? this.onTime / this.totalTime : null; }

  results() {
    return {
      Pontos: this.score,
      'Tempo na mira': `${this.onTime.toFixed(1)} s`,
      'Precisão (tempo na mira)': pct(this.accuracy),
    };
  }

  metrics() { return { score: this.score, accuracy: this.accuracy, onTimeS: this.onTime }; }
}
