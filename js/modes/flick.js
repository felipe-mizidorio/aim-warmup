import * as THREE from 'three';
import { Mode, pct, ms, avg } from './base.js';

// Modo Flicks: 3 alvos ficam ativos ao mesmo tempo na parede.
// Ao acertar um, ele reaparece em outro ponto. Mede acertos, precisão e
// o tempo médio entre um acerto e o próximo.

const TARGET_COUNT = 3;
const RADIUS = 0.35;
const WALL_Z = -12;
const AREA = { xMin: -6, xMax: 6, yMin: -1.5, yMax: 3.5 };
const MIN_GAP = RADIUS * 4; // distância mínima entre alvos

export class FlickMode extends Mode {
  constructor() {
    super();
    this.name = 'Flicks';
    this.geometry = new THREE.SphereGeometry(RADIUS, 32, 16);
    this.material = new THREE.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0x551010, roughness: 0.4 });
    this.targets = [];
    this.killTimes = [];
  }

  start(scene) {
    super.start(scene);
    this.lastKillAt = performance.now();
    for (let i = 0; i < TARGET_COUNT; i++) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      this.place(mesh);
      this.group.add(mesh);
      this.targets.push(mesh);
    }
  }

  place(mesh) {
    for (let tries = 0; tries < 50; tries++) {
      const x = THREE.MathUtils.randFloat(AREA.xMin, AREA.xMax);
      const y = THREE.MathUtils.randFloat(AREA.yMin, AREA.yMax);
      const clear = this.targets.every((t) => t === mesh || Math.hypot(t.position.x - x, t.position.y - y) > MIN_GAP);
      if (clear) { mesh.position.set(x, y, WALL_Z); mesh.updateMatrixWorld(); return; }
    }
    mesh.position.set(0, 1, WALL_Z);
    mesh.updateMatrixWorld();
  }

  shoot(raycaster) {
    this.shots++;
    const hit = raycaster.intersectObjects(this.targets, false)[0];
    if (!hit) return false;
    const now = performance.now();
    this.killTimes.push(now - this.lastKillAt);
    this.lastKillAt = now;
    this.hits++;
    this.place(hit.object);
    return true;
  }

  results() {
    return {
      Pontos: this.score,
      Acertos: this.hits,
      Tiros: this.shots,
      Precisão: pct(this.accuracy),
      'Tempo médio por alvo': ms(avg(this.killTimes)),
    };
  }

  metrics() {
    return { score: this.score, accuracy: this.accuracy, hits: this.hits, shots: this.shots, avgKillMs: avg(this.killTimes) };
  }

  dispose(scene) {
    super.dispose(scene);
    this.targets = [];
  }
}
