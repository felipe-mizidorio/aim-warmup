import { PROFILES, profileFor } from '../js/movement/profiles.js';
import { createBody, applyMovement, horizontalSpeed, isAccurate } from '../js/movement/physics.js';

const a = (c, m) => { if (!c) throw new Error('FALHOU: ' + m); console.log('ok', m); };
const near = (x, y, tol) => Math.abs(x - y) <= tol;

const DT = 1 / 128;
const U = 0.0254; // 1 unidade do CS2 em metros
const cs2 = PROFILES.cs2;
const val = PROFILES.valorant;
const input = (o = {}) => ({ forward: 0, right: 0, walk: false, crouch: false, jump: false, yaw: 0, ...o });

/** Roda a física por `seconds`, com um chão simples em y = 0 (a colisão de verdade vem na Tarefa 2). */
function simulate(body, inp, profile, seconds, onTick) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    const cur = typeof inp === 'function' ? inp(i * DT) : inp;
    applyMovement(body, cur, profile, DT);
    body.pos.x += body.vel.x * DT; body.pos.y += body.vel.y * DT; body.pos.z += body.vel.z * DT;
    if (!body.onGround && body.pos.y <= 0 && body.vel.y <= 0) { body.pos.y = 0; body.vel.y = 0; body.onGround = true; }
    if (onTick && onTick(body, (i + 1) * DT) === true) return (i + 1) * DT;
  }
  return null;
}

/** Tempo até a velocidade horizontal cair para `fraction` da corrida, saindo de corrida para a direita (+x). */
function timeToFraction(profile, fraction, counter) {
  const body = createBody();
  body.vel.x = profile.runSpeed;
  const inp = input({ right: counter ? -1 : 0 });
  return simulate(body, inp, profile, 2, (b) => (fraction === 0 ? b.vel.x <= 1e-9 : b.vel.x <= fraction * profile.runSpeed));
}

// ---------- Perfis ----------
a(near(cs2.runSpeed, 215 * U, 1e-9), 'CS2: corrida = 215 u/s (AK-47) em metros');
const copy = profileFor('cs2');
copy.friction = 99;
a(PROFILES.cs2.friction === 5.2, 'profileFor devolve cópia (mexer nela não muda o original)');

// ---------- CS2 ----------
{
  const b = createBody();
  simulate(b, input({ forward: 1 }), cs2, 1);
  const s = horizontalSpeed(b);
  a(s >= 0.99 * cs2.runSpeed && s <= cs2.runSpeed + 1e-9, `CS2: W por 1 s chega na velocidade de corrida (${(s / U).toFixed(1)} u/s)`);
}
{
  const release = timeToFraction(cs2, 0.34, false);
  const counter = timeToFraction(cs2, 0.34, true);
  a(release >= 0.18 && release <= 0.23, `CS2: só soltando, fica preciso em ${(release * 1000).toFixed(0)} ms (0,18–0,23 s)`);
  a(counter >= 0.06 && counter <= 0.10, `CS2: com counter-strafe, fica preciso em ${(counter * 1000).toFixed(0)} ms (0,06–0,10 s)`);
}
{
  const b = createBody();
  simulate(b, input({ forward: 1, walk: true }), cs2, 1);
  a(near(horizontalSpeed(b), 0.52 * cs2.runSpeed, 0.01 * cs2.runSpeed), 'CS2: Shift anda a 52% da corrida');
  const c = createBody();
  simulate(c, input({ forward: 1, crouch: true }), cs2, 1);
  a(near(horizontalSpeed(c), 0.34 * cs2.runSpeed, 0.01 * cs2.runSpeed), 'CS2: agachado anda a 34% da corrida');
  a(isAccurate(c, cs2), 'CS2: andando agachado continua preciso');
}
{
  const b = createBody();
  let top = 0;
  simulate(b, (t) => input({ jump: t < DT }), cs2, 1.2, (x) => { top = Math.max(top, x.pos.y); });
  a(top / U >= 55 && top / U <= 59, `CS2: pulo parado sobe ${(top / U).toFixed(1)} u (55–59)`);
}

/** 1 s no ar, girando a 180°/s para a esquerda, segurando A (e W se `holdW`). Começa a 5,461 m/s para a frente. */
function airStrafe(profile, holdW) {
  const b = createBody(0, 100, 0);
  b.onGround = false;
  b.vel.z = -5.461;
  simulate(b, (t) => input({ right: -1, forward: holdW ? 1 : 0, yaw: Math.PI * t }), profile, 1);
  return horizontalSpeed(b);
}
{
  const onlyA = airStrafe(cs2, false);
  const withW = airStrafe(cs2, true);
  a(onlyA > 7.0, `CS2: air strafe só com A ganha velocidade (${onlyA.toFixed(2)} m/s)`);
  a(onlyA > withW, `CS2: W segurado no ar ganha menos (${withW.toFixed(2)} < ${onlyA.toFixed(2)} m/s)`);
}

// ---------- Valorant ----------
{
  const exp = { release: [0.065, 0.110, 0.170], counter: [0.055, 0.104, 0.160] };
  for (const kind of ['release', 'counter']) {
    [0.61, 0.25, 0].forEach((f, i) => {
      const t = timeToFraction(val, f, kind === 'counter');
      a(t != null && near(t, exp[kind][i], 0.01), `Valorant (${kind === 'counter' ? 'counter-strafe' : 'só soltando'}): ${f * 100}% em ${(t * 1000).toFixed(0)} ms (meta ${exp[kind][i] * 1000} ms)`);
    });
  }
}
{
  const onlyA = airStrafe(val, false);
  const withW = airStrafe(val, true);
  a(Math.abs(onlyA - withW) / onlyA < 0.05, `Valorant: W no ar não atrapalha (${withW.toFixed(2)} vs ${onlyA.toFixed(2)} m/s)`);
}

// ---------- Precisão ----------
{
  const b = createBody(0, 5, 0);
  b.onGround = false;
  a(!isAccurate(b, cs2) && !isAccurate(b, val), 'no ar nunca é preciso, mesmo parado');
}

console.log('movement: tudo ok');
