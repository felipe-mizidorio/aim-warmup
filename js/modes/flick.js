import * as THREE from 'three';
import { Mode, pct, ms, avg, randomVelocity, DISTRACTOR_COLOR, DISTRACTOR_EMISSIVE } from './base.js';
import { DISTRACTOR_PENALTY } from '../difficulty.js';

// Modo Flicks: 3 alvos ficam ativos ao mesmo tempo na parede.
// Ao acertar um, ele reaparece em outro ponto. Mede acertos, precisão e
// o tempo médio entre um acerto e o próximo.
//
// Conforme o nível (js/difficulty.js): alvos menores e mais espalhados, que
// somem sozinhos depois de um tempo (ficam transparentes antes de sumir),
// andam pela parede, erros tiram pontos e alvos azuis não devem ser acertados.

const TARGET_COUNT = 3;
const WALL_Z = -12;
const FADE_FROM = 0.6; // fração do tempo de vida a partir da qual o alvo começa a sumir

export class FlickMode extends Mode {
  constructor(cfg) {
    super(cfg);
    this.name = 'Flicks';
    const { area } = cfg;
    this.area = { xMin: -area.x, xMax: area.x, yMin: area.yMin, yMax: area.yMax };
    this.geometry = new THREE.SphereGeometry(cfg.radius, 32, 16);
    this.material = new THREE.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0x551010, roughness: 0.4 });
    this.badMaterial = new THREE.MeshStandardMaterial({ color: DISTRACTOR_COLOR, emissive: DISTRACTOR_EMISSIVE, roughness: 0.4 });
    this.targets = [];      // alvos de verdade
    this.distractors = [];  // alvos azuis
    this.killTimes = [];
    this.expired = 0;
    this.distractorHits = 0;
  }

  get all() { return this.targets.concat(this.distractors); }

  start(scene) {
    super.start(scene);
    this.lastKillAt = performance.now();
    const add = (list, material) => {
      // Material próprio quando o alvo some aos poucos (a transparência é de cada alvo).
      const mat = this.cfg.lifetime ? material.clone() : material;
      if (this.cfg.lifetime) mat.transparent = true;
      const mesh = new THREE.Mesh(this.geometry, mat);
      list.push(mesh);
      this.place(mesh);
      this.group.add(mesh);
    };
    for (let i = 0; i < TARGET_COUNT; i++) add(this.targets, this.material);
    for (let i = 0; i < this.cfg.distractors; i++) add(this.distractors, this.badMaterial);
  }

  place(mesh) {
    const { xMin, xMax, yMin, yMax } = this.area;
    let x = 0, y = 1;
    for (let tries = 0; tries < 50; tries++) {
      const cx = THREE.MathUtils.randFloat(xMin, xMax);
      const cy = THREE.MathUtils.randFloat(yMin, yMax);
      if (this.all.every((t) => t === mesh || Math.hypot(t.position.x - cx, t.position.y - cy) > this.cfg.gap)) { x = cx; y = cy; break; }
    }
    mesh.position.set(x, y, WALL_Z);
    mesh.updateMatrixWorld();
    const u = mesh.userData;
    u.age = 0;
    // Os distratores trocam de lugar de tempos em tempos, mesmo sem tempo de vida.
    u.life = this.cfg.lifetime ?? (this.distractors.includes(mesh) ? 3 : null);
    if (this.cfg.move) Object.assign(u, randomVelocity(this.cfg.move.speed));
    if (this.cfg.lifetime) mesh.material.opacity = 1;
  }

  update(dt) {
    const { xMin, xMax, yMin, yMax } = this.area;
    for (const mesh of this.all) {
      const u = mesh.userData;
      if (this.cfg.move) {
        if (this.cfg.move.turn) {
          u.turnIn -= dt;
          if (u.turnIn <= 0) Object.assign(u, randomVelocity(this.cfg.move.speed));
        }
        const p = mesh.position;
        p.x += u.vx * dt;
        p.y += u.vy * dt;
        if (p.x < xMin || p.x > xMax) { p.x = THREE.MathUtils.clamp(p.x, xMin, xMax); u.vx *= -1; }
        if (p.y < yMin || p.y > yMax) { p.y = THREE.MathUtils.clamp(p.y, yMin, yMax); u.vy *= -1; }
        mesh.updateMatrixWorld();
      }
      if (u.life) {
        u.age += dt;
        if (u.age >= u.life) {
          if (this.targets.includes(mesh)) this.expired++;
          this.place(mesh);
        } else if (this.cfg.lifetime) {
          const t = u.age / u.life;
          mesh.material.opacity = t < FADE_FROM ? 1 : 1 - 0.75 * ((t - FADE_FROM) / (1 - FADE_FROM));
        }
      }
    }
  }

  shoot(raycaster) {
    this.shots++;
    const hit = raycaster.intersectObjects(this.all, false)[0];
    if (!hit) { this.penalty += this.cfg.missPenalty; return false; }
    if (this.distractors.includes(hit.object)) {
      this.distractorHits++;
      this.penalty += DISTRACTOR_PENALTY;
      this.place(hit.object);
      return false;
    }
    const now = performance.now();
    this.killTimes.push(now - this.lastKillAt);
    this.lastKillAt = now;
    this.hits++;
    this.place(hit.object);
    return true;
  }

  // A precisão conta só tiros nos alvos de verdade.
  results() {
    const out = {
      Pontos: this.score,
      Acertos: this.hits,
      Tiros: this.shots,
      Precisão: pct(this.accuracy),
      'Tempo médio por alvo': ms(avg(this.killTimes)),
    };
    if (this.cfg.lifetime) out['Alvos que sumiram'] = this.expired;
    if (this.cfg.distractors) out['Tiros nos azuis'] = this.distractorHits;
    if (this.penalty) out['Pontos perdidos'] = `−${this.penalty}`;
    return out;
  }

  metrics() {
    return {
      score: this.score, accuracy: this.accuracy, hits: this.hits, shots: this.shots, avgKillMs: avg(this.killTimes),
      expired: this.expired, distractorHits: this.distractorHits, penalty: this.penalty,
    };
  }

  dispose(scene) {
    if (this.cfg.lifetime) this.all.forEach((m) => m.material.dispose());
    super.dispose(scene);
    this.targets = [];
    this.distractors = [];
  }
}
