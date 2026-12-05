import { box } from './collision.js';

// Salas dos exercícios, como dados (coordenadas da física: chão em y = 0).
// Caixas genéricas, nada de mapas reais. Cabem na sala 3D (x de -20 a 20, z de -18 a 12).

export const ENEMY_EYE = 1.6;
const CORNER = { x: 1, z: 0 };     // quina da parede
const SPAWN = { x: -1.5, z: 1.5 };

// Distância (m) do inimigo até a quina, por variante.
const DIST = { short: [6, 12], wide: [3, 5], jiggle: [13, 17], crouch: [8, 12] };
const ANGLE = [15, 50]; // graus para a direita, a partir da frente (-z)

const rand = (min, max) => min + Math.random() * (max - min);

function cornerSpot(variant, eyeStand) {
  const [dMin, dMax] = DIST[variant];
  const d = rand(dMin, dMax), th = rand(...ANGLE) * Math.PI / 180;
  const pos = { x: CORNER.x + d * Math.sin(th), y: ENEMY_EYE, z: CORNER.z - d * Math.cos(th) };
  // Pré-mira: colada na quina, na altura da cabeça de alguém em pé.
  const aimAt = { x: CORNER.x + 0.3, y: eyeStand, z: CORNER.z };
  return { pos, aimAt };
}

export const ROOMS = {
  /** Parede com uma quina à direita; o jogador nasce atrás dela, os inimigos do outro lado. */
  corner(variant = 'short', eyeStand = 1.63) {
    const boxes = [box((-19.5 + CORNER.x) / 2, CORNER.z, CORNER.x + 19.5, 0.6, 3)];
    const enemySpots = Array.from({ length: 6 }, () => cornerSpot(variant, eyeStand));
    return { boxes, spawn: { ...SPAWN, yaw: -0.35 }, enemySpots, newSpot: () => cornerSpot(variant, eyeStand) };
  },
};
