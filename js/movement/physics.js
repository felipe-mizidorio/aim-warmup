// Física do jogador, sem colisão e sem Three.js (roda no Node para os testes).
// Atualiza só a velocidade; quem move a posição é a colisão (collision.js).
//
// Direções seguem a câmera: frente = (-sin yaw, 0, -cos yaw), direita = (cos yaw, 0, -sin yaw).

export function createBody(x = 0, y = 0, z = 0) {
  return { pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, onGround: true, crouch: 0, jumpWasHeld: false, wasAirborne: false };
}

export const horizontalSpeed = (body) => Math.hypot(body.vel.x, body.vel.z);

/** Velocidade máxima para o input atual: agachado vence andar. */
export function maxSpeed(body, input, profile) {
  const factor = input.crouch ? profile.crouchFactor : input.walk ? profile.walkFactor : 1;
  return profile.runSpeed * factor;
}

/** Tiro preciso: no chão e abaixo do limite de velocidade do perfil. */
export function isAccurate(body, profile) {
  return body.onGround && horizontalSpeed(body) <= profile.accurateSpeed + 1e-9;
}

function wishDirection(input) {
  const s = Math.sin(input.yaw), c = Math.cos(input.yaw);
  const x = -s * input.forward + c * input.right;
  const z = -c * input.forward - s * input.right;
  const len = Math.hypot(x, z);
  return len > 1e-9 ? { x: x / len, z: z / len } : null;
}

export function applyMovement(body, input, profile, dt) {
  // Agachar é gradual (a altura dos olhos desce em crouchTime).
  const target = input.crouch ? 1 : 0;
  const step = dt / profile.crouchTime;
  body.crouch = body.crouch < target ? Math.min(target, body.crouch + step) : Math.max(target, body.crouch - step);

  // Pulo só na borda de apertar (ou clique da rodinha) e só no chão. No tick do pulo não há atrito (é o que permite o bunny hop).
  if (body.onGround && ((input.jump && !body.jumpWasHeld) || input.jumpPress)) {
    body.vel.y = profile.jumpSpeed;
    body.onGround = false;
  }
  body.jumpWasHeld = input.jump;

  const wish = wishDirection(input);
  const wishSpeed = wish ? maxSpeed(body, input, profile) : 0;
  if (profile.model === 'source') sourceMove(body, wish, wishSpeed, profile, dt);
  else valorantMove(body, wish, wishSpeed, profile, dt);

  if (!body.onGround) body.vel.y -= profile.gravity * dt;
  else body.vel.y = 0;
}

// ---------- CS2 (motor Source) ----------
function sourceMove(body, wish, wishSpeed, p, dt) {
  const v = body.vel;
  if (body.onGround) {
    const speed = Math.hypot(v.x, v.z);
    if (speed > 0) {
      const control = Math.max(speed, p.stopSpeed);
      const newSpeed = Math.max(speed - control * p.friction * dt, 0);
      v.x *= newSpeed / speed; v.z *= newSpeed / speed;
    }
    if (wish) accelerate(v, wish, wishSpeed, p.accelerate * p.runSpeed * dt);
  } else if (wish) {
    // No ar o ganho por passo é limitado a airSpeedCap na direção desejada:
    // por isso só ganha velocidade com a direção desejada quase perpendicular à velocidade (A/D + mouse, sem W).
    accelerate(v, wish, Math.min(wishSpeed, p.airSpeedCap), p.airAccelerate * p.runSpeed * dt);
  }
}

function accelerate(v, wish, wishSpeed, maxGain) {
  const current = v.x * wish.x + v.z * wish.z;
  const add = wishSpeed - current;
  if (add <= 0) return;
  const gain = Math.min(maxGain, add);
  v.x += gain * wish.x; v.z += gain * wish.z;
}

// ---------- Valorant ----------
/** Desaceleração (m/s²) na fração de velocidade f, pela inclinação do trecho da curva que contém f. */
function curveDecel(curve, f, runSpeed) {
  if (f <= 0) return 0;
  for (let i = 0; i < curve.length - 1; i++) {
    const [f0, t0] = curve[i], [f1, t1] = curve[i + 1];
    if (f > f1 || i === curve.length - 2) return ((f0 - f1) * runSpeed) / (t1 - t0);
  }
  return 0;
}

/** Reduz um valor positivo seguindo a curva de freio. */
function brake(value, curve, runSpeed, dt) {
  return Math.max(value - curveDecel(curve, value / runSpeed, runSpeed) * dt, 0);
}

function valorantMove(body, wish, wishSpeed, p, dt) {
  const v = body.vel;
  const speed = Math.hypot(v.x, v.z);
  if (!body.onGround) {
    if (!wish) return;
    // No ar: vira a velocidade para a direção desejada aos poucos; W não atrapalha.
    const limit = Math.max(speed, wishSpeed);
    let dx = wish.x * limit - v.x, dz = wish.z * limit - v.z;
    const dlen = Math.hypot(dx, dz), maxD = p.airControl * dt;
    if (dlen > maxD) { dx *= maxD / dlen; dz *= maxD / dlen; }
    v.x += dx; v.z += dz;
    // Virar não faz perder velocidade; só não passa do limite.
    const s = Math.hypot(v.x, v.z);
    const keep = Math.min(Math.max(s, speed), limit);
    if (s > 1e-9) { v.x *= keep / s; v.z *= keep / s; }
    return;
  }
  if (!wish) {
    if (speed > 0) { const ns = brake(speed, p.brakeCurve, p.runSpeed, dt); v.x *= ns / speed; v.z *= ns / speed; }
    return;
  }
  // Separa a velocidade em paralela (na direção desejada) e perpendicular.
  let par = v.x * wish.x + v.z * wish.z;
  let px = v.x - par * wish.x, pz = v.z - par * wish.z;
  const perp = Math.hypot(px, pz);
  if (perp > 0) { const np = brake(perp, p.brakeCurve, p.runSpeed, dt); px *= np / perp; pz *= np / perp; }
  if (par < 0) par = -brake(-par, p.counterCurve, p.runSpeed, dt); // counter-strafe
  else if (par > wishSpeed) par = Math.max(brake(par, p.brakeCurve, p.runSpeed, dt), wishSpeed);
  else par = Math.min(par + p.groundAccel * dt, wishSpeed);
  v.x = px + par * wish.x; v.z = pz + par * wish.z;
}
