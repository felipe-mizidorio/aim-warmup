import * as THREE from 'three';

// Base comum aos modos de treino.
//
// Cada modo implementa:
//   start(scene, ctx)        cria seus objetos na cena
//   update(dt, ctx)          roda a cada quadro
//   shoot(raycaster, ctx)    clique do jogador; retorna true se acertou. Pode marcar
//                            this.lastShot ('head' | 'body' | 'early' | 'none') para
//                            escolher o som; sem marca, vale acerto ou erro.
//   results()                { rótulo: texto } para a tela de resultado
//   metrics()                números crus (usados depois para o histórico)
//   dispose(scene)           remove seus objetos
//
// ctx = { camera, aimRay(): Raycaster saindo do centro da mira, message(texto) }
//
// O construtor recebe os parâmetros do nível de dificuldade para o modo
// (veja js/difficulty.js). `penalty` guarda os pontos perdidos por erros.

export class Mode {
  constructor(cfg = {}) {
    this.cfg = cfg;
    this.group = new THREE.Group();
    this.hits = 0;
    this.shots = 0;
    this.penalty = 0;
    this.lastShot = null;
  }

  start(scene) { scene.add(this.group); }
  update() {}
  shoot() { this.shots++; return false; }

  get score() { return Math.max(0, this.hits * 100 - this.penalty); }
  get accuracy() { return this.shots ? this.hits / this.shots : null; }

  results() { return { Pontos: this.score, Precisão: pct(this.accuracy) }; }
  metrics() { return { score: this.score, accuracy: this.accuracy }; }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.group.clear();
  }
}

export const pct = (v) => (v == null ? '–' : `${(v * 100).toFixed(1)}%`);
export const ms = (v) => (v == null ? '–' : `${Math.round(v)} ms`);
export const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

/** Ponto a `dist` unidades da câmera, desviado em graus da direção da mira atual. */
export function pointNearAim(camera, dist, yawOffsetDeg, pitchOffsetDeg) {
  const yaw = camera.rotation.y + THREE.MathUtils.degToRad(yawOffsetDeg);
  const pitch = camera.rotation.x + THREE.MathUtils.degToRad(pitchOffsetDeg);
  return new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch) * dist,
    Math.sin(pitch) * dist,
    -Math.cos(yaw) * Math.cos(pitch) * dist,
  ).add(camera.position);
}

/** Cor dos alvos que não devem ser acertados (distratores), igual em todos os modos. */
export const DISTRACTOR_COLOR = 0x3d8bff;
export const DISTRACTOR_EMISSIVE = 0x0b2a66;

/**
 * Movimento simples na parede: velocidade em x/y que, se `turn`, muda de
 * direção em intervalos aleatórios. Retorna { vx, vy, turnIn }.
 */
export function randomVelocity(speed) {
  const a = Math.random() * Math.PI * 2;
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, turnIn: THREE.MathUtils.randFloat(0.5, 1.2) };
}

/** Número aleatório em [min, max] com sinal aleatório. */
export const signedRand = (min, max) => THREE.MathUtils.randFloat(min, max) * (Math.random() < 0.5 ? -1 : 1);
