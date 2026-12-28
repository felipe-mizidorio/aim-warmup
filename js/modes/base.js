import * as THREE from 'three';

// Common base of the training modes.
//
// Each mode implements:
//   start(scene, ctx)        creates its objects in the scene
//   update(dt, ctx)          runs every frame
//   shoot(raycaster, ctx)    player click; returns true on a hit. May set
//                            this.lastShot ('head' | 'body' | 'early' | 'none') to
//                            pick the sound; otherwise it is a plain hit or miss.
//   results()                { label: text } for the results screen (player-facing, in Portuguese)
//   metrics()                raw numbers (saved to the history)
//   dispose(scene)           removes its objects
//
// ctx = { camera, aimRay(): Raycaster from the crosshair center, message(text) }
//
// The constructor receives the difficulty parameters for the mode (see
// js/difficulty.js). `penalty` holds the points lost to misses.

export class Mode {
  constructor(cfg = {}) {
    this.cfg = cfg;
    this.group = new THREE.Group();
    this.hits = 0;
    this.shots = 0;
    this.penalty = 0;
    this.lastShot = null;
  }

  start(scene) {
    scene.add(this.group);
  }
  update() {}
  shoot() {
    this.shots++;
    return false;
  }

  get score() {
    return Math.max(0, this.hits * 100 - this.penalty);
  }
  get accuracy() {
    return this.shots ? this.hits / this.shots : null;
  }

  results() {
    return { Pontos: this.score, Precisão: pct(this.accuracy) };
  }
  metrics() {
    return { score: this.score, accuracy: this.accuracy };
  }

  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    this.group.clear();
  }
}

export const pct = (v) => (v == null ? '–' : `${(v * 100).toFixed(1)}%`);
export const ms = (v) => (v == null ? '–' : `${Math.round(v)} ms`);
export const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

/** Point `dist` units away from the camera, offset in degrees from the current aim direction. */
export function pointNearAim(camera, dist, yawOffsetDeg, pitchOffsetDeg) {
  const yaw = camera.rotation.y + THREE.MathUtils.degToRad(yawOffsetDeg);
  const pitch = camera.rotation.x + THREE.MathUtils.degToRad(pitchOffsetDeg);
  return new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch) * dist,
    Math.sin(pitch) * dist,
    -Math.cos(yaw) * Math.cos(pitch) * dist,
  ).add(camera.position);
}

/** Color of the targets that must not be hit (distractors), the same in every mode. */
export const DISTRACTOR_COLOR = 0x3d8bff;
export const DISTRACTOR_EMISSIVE = 0x0b2a66;

/**
 * Simple movement on the wall: x/y velocity which, with `turn`, changes
 * direction at random intervals. Returns { vx, vy, turnIn }.
 */
export function randomVelocity(speed) {
  const a = Math.random() * Math.PI * 2;
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, turnIn: THREE.MathUtils.randFloat(0.5, 1.2) };
}

/** Random number in [min, max] with a random sign. */
export const signedRand = (min, max) => THREE.MathUtils.randFloat(min, max) * (Math.random() < 0.5 ? -1 : 1);
