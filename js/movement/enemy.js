import { lineOfSight } from './collision.js';

// Inimigo parado que segura um ângulo e atira de volta (coordenadas da física).
//
// Modelo de mira: a mira dele fica parada na pré-mira. Quando você fica
// visível, ele espera o tempo de reação; se você não está na mira dele, gasta
// um ajuste fixo (ADJUST_MS) e gira até você a swingDegPerS. Quando a mira
// chega a menos de 1,5° da sua cabeça, ele acerta. Aparecer longe da pré-mira
// (wide peek) ou abaixo dela (crouch peek) dá tempo a mais.

const HIT_DEG = 1.5;
const ADJUST_MS = 100;
const RAD = Math.PI / 180;

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const norm = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const angleBetween = (a, b) => Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z)));

/** Gira a direção `from` até `to` em no máximo `maxRad`. */
function rotateToward(from, to, maxRad) {
  const ang = angleBetween(from, to);
  if (ang <= maxRad || ang < 1e-9) return { ...to };
  const t = maxRad / ang, s = Math.sin(ang);
  const k1 = Math.sin((1 - t) * ang) / s, k2 = Math.sin(t * ang) / s;
  return norm({ x: from.x * k1 + to.x * k2, y: from.y * k1 + to.y * k2, z: from.z * k1 + to.z * k2 });
}

/** Ponto da cabeça do jogador (altura dos olhos atual). */
export function playerHead(body, profile) {
  return { x: body.pos.x, y: body.pos.y + profile.eyeStand + (profile.eyeCrouch - profile.eyeStand) * body.crouch, z: body.pos.z };
}

export function createEnemy({ pos, aimAt, reactionMs = 250, swingDegPerS = 360 }) {
  return { pos: { ...pos }, aim: norm(sub(aimAt, pos)), reactionMs, swingDegPerS, state: 'idle', wait: 0 };
}

/** Avança o inimigo. Retorna o estado: 'idle' | 'reacting' | 'swinging' | 'fired'. */
export function updateEnemy(enemy, dt, body, profile, boxes) {
  if (enemy.state === 'fired') return 'fired';
  const head = playerHead(body, profile);
  const points = [head, { ...head, y: body.pos.y + 0.6 * (head.y - body.pos.y) }, { ...head, y: body.pos.y + 0.1 }];
  const visible = points.some((p) => lineOfSight(enemy.pos, p, boxes));
  if (!visible) { enemy.state = 'idle'; return 'idle'; }

  const want = norm(sub(head, enemy.pos));
  if (enemy.state === 'idle') { enemy.state = 'reacting'; enemy.wait = enemy.reactionMs / 1000; }
  if (enemy.state === 'reacting') {
    enemy.wait -= dt;
    if (enemy.wait > 1e-9) return 'reacting';
    // Reagiu: se você não está na mira, ainda precisa ajustar.
    if (angleBetween(enemy.aim, want) < HIT_DEG * RAD) { enemy.state = 'fired'; return 'fired'; }
    enemy.state = 'swinging';
    enemy.wait = ADJUST_MS / 1000;
    return 'swinging';
  }
  // swinging: primeiro o ajuste fixo, depois o giro.
  if (enemy.wait > 1e-9) { enemy.wait -= dt; return 'swinging'; }
  enemy.aim = rotateToward(enemy.aim, want, enemy.swingDegPerS * RAD * dt);
  if (angleBetween(enemy.aim, want) < HIT_DEG * RAD) enemy.state = 'fired';
  return enemy.state;
}

/** Você vê o inimigo? (linha de visão dos seus olhos até a cabeça dele) */
export const playerSawEnemy = (playerEye, enemy, boxes) => lineOfSight(playerEye, enemy.pos, boxes);

/** Caixas de acerto (coordenadas da física): cabeça em volta dos olhos, corpo até o chão. */
export function enemyHitBoxes(enemy) {
  const { x, y, z } = enemy.pos;
  return {
    head: { min: { x: x - 0.13, y: y - 0.12, z: z - 0.13 }, max: { x: x + 0.13, y: y + 0.16, z: z + 0.13 } },
    body: { min: { x: x - 0.25, y: 0, z: z - 0.25 }, max: { x: x + 0.25, y: y - 0.12, z: z + 0.25 } },
  };
}
