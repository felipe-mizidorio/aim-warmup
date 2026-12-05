// Colisão do jogador (uma caixa) contra caixas alinhadas aos eixos, e linha de visão.
// O chão em y = 0 sempre existe.

const EPS = 1e-6;
const GROUND_PROBE = 0.01; // distância para considerar "em cima" de algo

/** Caixa com centro (cx, cz) no chão y0, largura w (x), profundidade d (z) e altura h. */
export function box(cx, cz, w, d, h, y0 = 0) {
  return { min: { x: cx - w / 2, y: y0, z: cz - d / 2 }, max: { x: cx + w / 2, y: y0 + h, z: cz + d / 2 } };
}

const bodyHeight = (body, p) => p.standHeight + (p.crouchHeight - p.standHeight) * body.crouch;

function hull(pos, hw, h) {
  return { min: { x: pos.x - hw, y: pos.y, z: pos.z - hw }, max: { x: pos.x + hw, y: pos.y + h, z: pos.z + hw } };
}

const overlaps = (a, b) =>
  a.min.x < b.max.x - EPS && a.max.x > b.min.x + EPS &&
  a.min.y < b.max.y - EPS && a.max.y > b.min.y + EPS &&
  a.min.z < b.max.z - EPS && a.max.z > b.min.z + EPS;

/** Move a posição pela velocidade, eixo a eixo (Y, X, Z), parando nas caixas. */
export function moveAndCollide(body, profile, dt, boxes) {
  const hw = profile.halfWidth;
  // Levantar com teto em cima: continua agachado.
  if (body.crouch < 1 && boxes.some((b) => overlaps(hull(body.pos, hw, bodyHeight(body, profile)), b))) body.crouch = 1;
  const h = bodyHeight(body, profile);

  for (const axis of ['y', 'x', 'z']) {
    const delta = body.vel[axis] * dt;
    if (delta === 0) continue;
    body.pos[axis] += delta;
    for (const b of boxes) {
      if (!overlaps(hull(body.pos, hw, h), b)) continue;
      const half = axis === 'y' ? 0 : hw;
      if (axis === 'y') body.pos.y = delta > 0 ? b.min.y - h : b.max.y;
      else body.pos[axis] = delta > 0 ? b.min[axis] - half : b.max[axis] + half;
      body.vel[axis] = 0;
    }
    if (axis === 'y' && body.pos.y < 0) { body.pos.y = 0; body.vel.y = 0; }
  }

  // Está no chão se encostou no piso ou no topo de alguma caixa (e não está subindo).
  // Encosta (snap) no que estiver a menos de GROUND_PROBE embaixo dos pés.
  let grounded = false;
  if (body.vel.y <= 0) {
    if (body.pos.y <= GROUND_PROBE) { body.pos.y = 0; grounded = true; }
    const feet = hull({ x: body.pos.x, y: body.pos.y - GROUND_PROBE, z: body.pos.z }, hw, GROUND_PROBE);
    for (const b of boxes) {
      if (overlaps(feet, b) && b.max.y <= body.pos.y + EPS) { body.pos.y = b.max.y; grounded = true; }
    }
    if (grounded) body.vel.y = 0;
  }
  if (grounded && body.wasAirborne) {
    body.vel.x *= profile.landingSpeedFactor;
    body.vel.z *= profile.landingSpeedFactor;
  }
  body.onGround = grounded;
  body.wasAirborne = !grounded;
}

/** O segmento de a até b passa pela caixa? (método das "fatias") */
export function segmentHitsBox(a, b, box) {
  let t0 = 0, t1 = 1;
  for (const k of ['x', 'y', 'z']) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-12) {
      if (a[k] < box.min[k] || a[k] > box.max[k]) return false;
      continue;
    }
    let ta = (box.min[k] - a[k]) / d, tb = (box.max[k] - a[k]) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

export const lineOfSight = (a, b, boxes) => !boxes.some((box) => segmentHitsBox(a, b, box));
