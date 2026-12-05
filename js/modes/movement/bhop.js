import * as THREE from 'three';
import { avg } from '../base.js';
import { MovementMode } from './base.js';
import { ROOMS } from '../../movement/rooms.js';
import { horizontalSpeed } from '../../movement/physics.js';

// Bunny hop: percurso reto com obstáculos baixos. O tempo conta da largada à
// faixa de chegada. Regra do jogo escolhido: no CS2, segurar W no ar atrapalha
// (o jogo avisa); no Valorant, não.

const FINISH_MATERIAL = new THREE.MeshStandardMaterial({ color: 0x3fb950, emissive: 0x0f3d1a, roughness: 0.6 });
const U = 0.0254;

export class BhopMode extends MovementMode {
  constructor() {
    super();
    this.name = 'Bunny hop';
    const course = ROOMS.bhopCourse();
    this.boxes = course.boxes;
    this.spawn = course.spawn;
    this.finish = course.finish;
    this.startX = course.startX;
    this.runTimes = [];
    this.topSpeedMs = 0;
    this.runStart = null;
    this.t = 0;
  }

  get runs() { return this.runTimes.length; }

  start(scene, ctx) {
    super.start(scene, ctx);
    this.addBoxMesh(this.finish, FINISH_MATERIAL);
    ctx.message('Pule até a faixa verde o mais rápido possível');
  }

  update(dt, ctx) {
    this.t += dt;
    const p = ctx.player, pos = p.body.pos;
    this.profileId = p.profile.id;
    if (this.runStart == null && pos.x > this.startX) { this.runStart = this.t; ctx.message(''); }
    if (this.runStart != null) this.topSpeedMs = Math.max(this.topSpeedMs, horizontalSpeed(p.body));
    const f = this.finish;
    if (pos.x >= f.min.x && pos.x <= f.max.x && pos.z >= f.min.z && pos.z <= f.max.z) {
      const time = this.t - (this.runStart ?? this.t);
      this.runTimes.push(time);
      ctx.flash(`Percurso: ${time.toFixed(2)} s`, 'ok');
      p.reset();
      this.runStart = null;
      return;
    }
    // CS2: W segurado no ar mata o ganho de velocidade do air strafe.
    if (p.profile.id === 'cs2' && !p.body.onGround && ctx.input?.forward > 0) ctx.message('Solte o W no ar');
    else if (this.warned) ctx.message('');
    this.warned = p.profile.id === 'cs2' && !p.body.onGround && ctx.input?.forward > 0;
  }

  shoot(raycaster, ctx) { return false; }

  get score() { return this.runs * 100; }

  results() {
    const unit = (v) => (this.profileId === 'valorant' ? `${v.toFixed(2)} m/s` : `${Math.round(v / U)} u/s`);
    return {
      'Melhor percurso': this.runs ? `${Math.min(...this.runTimes).toFixed(2)} s` : '–',
      'Média': this.runs ? `${avg(this.runTimes).toFixed(2)} s` : '–',
      Percursos: this.runs,
      'Velocidade máxima': unit(this.topSpeedMs),
    };
  }

  metrics() {
    return {
      score: this.score, runs: this.runs, bestRunS: this.runs ? Math.min(...this.runTimes) : null,
      avgRunS: avg(this.runTimes), topSpeed: this.topSpeedMs,
    };
  }
}
