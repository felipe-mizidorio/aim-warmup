import * as THREE from 'three';
import { Mode } from '../base.js';
import { box } from '../../movement/collision.js';

// Base dos modos de movimento. A física usa o chão em y = 0; a sala 3D tem o
// chão em y = -3, então tudo do "mundo" fica num grupo deslocado.

export const FLOOR_Y = -3;

// Paredes da sala (a mesma caixa 3D dos modos de mira): x de -20 a 20, z de -18 a 12.
export const ROOM_WALLS = [
  box(-20.5, -3, 1, 32, 16), box(20.5, -3, 1, 32, 16),
  box(0, -18.5, 42, 1, 16), box(0, 12.5, 42, 1, 16),
];

const BOX_MATERIAL = new THREE.MeshStandardMaterial({ color: 0x6b7480, roughness: 0.9 });
const EDGE_MATERIAL = new THREE.LineBasicMaterial({ color: 0x2a3038 });

export class MovementMode extends Mode {
  static usesMovement = true;

  constructor() {
    super();
    this.usesMovement = true;
    this.boxes = [];             // caixas do exercício (as paredes da sala entram sozinhas)
    this.spawn = { x: 0, z: 0, yaw: 0 };
    this.world = new THREE.Group();
    this.world.position.y = FLOOR_Y;
    this.movingShots = 0;
    this.shotSpeeds = [];
  }

  /** Caixas para a colisão: as do exercício mais as paredes da sala. */
  get collisionBoxes() { return [...this.boxes, ...ROOM_WALLS]; }

  start(scene, ctx) {
    super.start(scene, ctx);
    this.group.add(this.world);
    for (const b of this.boxes) this.addBoxMesh(b);
  }

  addBoxMesh(b, material = BOX_MATERIAL) {
    const size = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
    const geo = new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), EDGE_MATERIAL));
    this.world.add(mesh);
    return mesh;
  }

  /** Registra a velocidade no tiro; tiro andando mostra o aviso. Retorna { speed, accurate }. */
  moveShot(ctx) {
    const info = ctx.player.shotInfo();
    this.shotSpeeds.push(info.speed);
    if (!info.accurate) {
      this.movingShots++;
      ctx.flash(`Atirou andando (${ctx.player.formatSpeed(info.speed)})`, 'bad');
    }
    return info;
  }
}
