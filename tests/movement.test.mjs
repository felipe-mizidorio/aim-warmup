import { PROFILES, profileFor } from '../js/movement/profiles.js';
import { createBody, applyMovement, horizontalSpeed, isAccurate } from '../js/movement/physics.js';
import { box, moveAndCollide, segmentHitsBox, lineOfSight } from '../js/movement/collision.js';
import { createKeyState, keyDown, keyUp, releaseAll, wheelJump, inputFromKeys } from '../js/movement/input.js';
import { Player } from '../js/movement/player.js';
import { ROOMS } from '../js/movement/rooms.js';
import { createEnemy, updateEnemy, playerHead, playerSawEnemy, enemyHitBoxes } from '../js/movement/enemy.js';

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
a(val.runSpeed === 5.4 && near(val.accurateSpeed, 1.485, 1e-9), 'Valorant: corrida de rifle 5,4 m/s (6,75 é com faca) e precisão abaixo de 1,485 m/s');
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

// ---------- Colisão ----------
/** Física + colisão em passos de 1/128 s. */
function world(body, inp, profile, boxes, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    applyMovement(body, typeof inp === 'function' ? inp(i * DT) : inp, profile, DT);
    moveAndCollide(body, profile, DT, boxes);
  }
}
{
  const wall = box(2.5, 0, 1, 10, 3); // parede de x = 2 a 3
  const b = createBody(1.2, 0, 0);
  world(b, input({ right: 1 }), cs2, [wall], 0.25);
  a(b.pos.x + cs2.halfWidth <= 2 + 1e-6, 'colisão: correndo contra a parede, não atravessa');
  a(b.vel.x === 0, 'colisão: velocidade contra a parede zera');
  const d = createBody(1.2, 0, 0);
  world(d, input({ right: 1, forward: 1 }), cs2, [wall], 1);
  a(d.pos.x + cs2.halfWidth <= 2 + 1e-6 && d.pos.z < -2, `colisão: na diagonal, desliza ao longo da parede (z = ${d.pos.z.toFixed(2)})`);
}
{
  const crate = box(0, 0, 2, 2, 1);
  const b = createBody(0, 3, 0);
  b.onGround = false;
  world(b, input(), cs2, [crate], 1.5);
  a(b.onGround && near(b.pos.y, 1, 1e-6), 'colisão: cai em cima da caixa e fica no topo');
  const edge = createBody(0, 1, 0);
  world(edge, input({ right: 1 }), cs2, [crate], 1);
  a(near(edge.pos.y, 0, 1e-6) && edge.onGround, 'colisão: sai da beirada da caixa e cai no chão');
}
{
  const ceiling = box(0, 0, 4, 4, 0.5, 1.5); // teto de 1,5 m a 2 m
  const b = createBody(0, 0, 0);
  b.crouch = 1;
  world(b, input(), cs2, [ceiling], 0.5);
  a(b.crouch === 1, 'colisão: agachado embaixo de teto baixo não levanta');
}
{
  const b = createBody(0, 0.01, 0);
  b.onGround = false; b.wasAirborne = true;
  b.vel.x = cs2.runSpeed; b.vel.y = -1;
  applyMovement(b, input(), cs2, DT);
  const before = horizontalSpeed(b);
  moveAndCollide(b, cs2, DT, []);
  a(b.onGround && near(horizontalSpeed(b), before * cs2.landingSpeedFactor, 1e-9), 'aterrissar perde velocidade (stamina do CS2)');
}
{
  const wall = box(0, -5, 4, 1, 3);
  const eye = { x: 0, y: 1.6, z: 0 };
  a(!lineOfSight(eye, { x: 0, y: 1.6, z: -10 }, [wall]), 'linha de visão: parede bloqueia');
  a(lineOfSight(eye, { x: 5, y: 1.6, z: -10 }, [wall]), 'linha de visão: livre ao lado da parede');
  a(segmentHitsBox(eye, { x: 0, y: 1.6, z: -10 }, wall) && !segmentHitsBox(eye, { x: 0, y: 1.6, z: -3 }, wall), 'segmento só bate se chega na caixa');
}

// ---------- Teclado ----------
{
  const binds = { crouch: 'ControlLeft' };
  const k = createKeyState();
  keyDown(k, 'KeyA'); keyDown(k, 'KeyD');
  a(inputFromKeys(k, binds, 0, 0).right === 0, 'teclado: A + D juntos se anulam (counter-strafe)');
  keyUp(k, 'KeyA');
  a(inputFromKeys(k, binds, 0, 0).right === 1, 'teclado: soltando A, D anda para a direita');
  keyDown(k, 'KeyW');
  releaseAll(k);
  const idle = inputFromKeys(k, binds, 0, 0);
  a(idle.forward === 0 && idle.right === 0, 'teclado: releaseAll solta tudo (sem tecla presa ao perder o foco)');
  wheelJump(k, 1000);
  a(inputFromKeys(k, binds, 0, 1001).jumpPress && !inputFromKeys(k, binds, 0, 1002).jumpPress, 'teclado: cada clique da rodinha é um aperto de pulo (usado uma vez)');
  keyDown(k, 'KeyC');
  a(!inputFromKeys(k, binds, 0, 0).crouch && inputFromKeys(k, { crouch: 'KeyC' }, 0, 0).crouch, 'teclado: agachar segue a tecla escolhida');
}

// ---------- Jogador ----------
{
  const W = input({ forward: 1 });
  const big = new Player(cs2, [], { x: 0, z: 0, yaw: 0 });
  big.update(1.0, W); // quadro travado: limitado a 0,25 s
  const small = new Player(cs2, [], { x: 0, z: 0, yaw: 0 });
  for (let i = 0; i < 32; i++) small.update(DT, W);
  a(near(big.body.pos.z, small.body.pos.z, Math.abs(small.body.pos.z) * 0.01), 'jogador: quadro de 1 s anda o mesmo que 0,25 s em passos de 1/128');
  const wall = box(0, -1.5, 4, 0.2, 3);
  const p = new Player(cs2, [wall], { x: 0, z: 0, yaw: 0 });
  for (let i = 0; i < 10; i++) p.update(1.0, W);
  a(p.body.pos.z - cs2.halfWidth >= -1.4 - 1e-6, 'jogador: quadros travados não atravessam parede fina');
  const c = new Player(cs2, [], { x: 0, z: 0, yaw: 0 });
  a(near(c.eyePosition.y, cs2.eyeStand, 1e-9), 'jogador: olhos na altura em pé');
  for (let i = 0; i < 20; i++) c.update(1 / 128, input({ crouch: true }));
  a(near(c.eyePosition.y, cs2.eyeCrouch, 1e-9), 'jogador: olhos descem até a altura agachado em crouchTime');
  const s = new Player(cs2, [], { x: 0, z: 0, yaw: 0 });
  for (let i = 0; i < 128; i++) s.update(DT, W);
  const info = s.shotInfo();
  a(near(info.speed, 215, 2) && !info.accurate, `jogador: shotInfo em u/s no CS2 (${info.speed.toFixed(1)})`);
}

// ---------- Inimigos ----------
/** Roda o inimigo até `fired` (ou `seconds`), com o jogador visível enquanto `visible(t)`; devolve o tempo em ms ou null. */
function timeToFire(enemy, body, boxesAt, seconds = 2) {
  for (let i = 1; i <= Math.round(seconds / DT); i++) {
    const t = i * DT;
    if (updateEnemy(enemy, DT, body, cs2, boxesAt(t)) === 'fired') return t * 1000;
  }
  return null;
}
{
  const enemyPos = { x: 0, y: 1.6, z: -10 };
  const standing = createBody(0, 0, 0);
  const head = playerHead(standing, cs2);
  const wall = box(0, -5, 6, 0.4, 4);

  const hidden = createEnemy({ pos: enemyPos, aimAt: head });
  a(timeToFire(hidden, standing, () => [wall]) === null && hidden.state === 'idle', 'inimigo: jogador escondido, nunca atira');

  const t0 = timeToFire(createEnemy({ pos: enemyPos, aimAt: head }), standing, () => []);
  a(t0 >= 250 && t0 <= 270, `inimigo: jogador na pré-mira leva o tiro em ${t0?.toFixed(0)} ms (250–270)`);

  // Pré-mira 30° para o lado: reação + ajuste fixo + giro de 28,5° a 360°/s.
  const dx = head.x - enemyPos.x, dz = head.z - enemyPos.z, r = Math.PI / 6;
  const off = { x: enemyPos.x + dx * Math.cos(r) - dz * Math.sin(r), y: head.y, z: enemyPos.z + dx * Math.sin(r) + dz * Math.cos(r) };
  const t30 = timeToFire(createEnemy({ pos: enemyPos, aimAt: off }), standing, () => []);
  a(t30 >= 420 && t30 <= 450, `inimigo: aparecer 30° fora da pré-mira dá mais tempo (${t30?.toFixed(0)} ms, 420–450)`);

  const crouched = createBody(0, 0, 0);
  crouched.crouch = 1;
  const tc = timeToFire(createEnemy({ pos: enemyPos, aimAt: head }), crouched, () => []);
  a(tc - t0 >= 90, `inimigo: agachado abaixo da pré-mira dá mais tempo (${tc?.toFixed(0)} vs ${t0?.toFixed(0)} ms)`);

  const peeker = createEnemy({ pos: enemyPos, aimAt: head });
  a(timeToFire(peeker, standing, (t) => (t < 0.2 ? [] : [wall])) === null, 'inimigo: sumir aos 200 ms evita o tiro');

  const eye = { x: 0, y: cs2.eyeStand, z: 0 };
  a(playerSawEnemy(eye, peeker, []) && !playerSawEnemy(eye, peeker, [wall]), 'jogador vê o inimigo só com linha de visão');
  const hb = enemyHitBoxes(peeker);
  a(hb.head.min.y > hb.body.max.y - 1e-9 && hb.head.max.y > enemyPos.y, 'hitbox: cabeça em cima do corpo, na altura dos olhos');
}

// ---------- Salas ----------
for (const variant of ['short', 'wide', 'jiggle', 'crouch']) {
  let ok = true, count = 0;
  for (let i = 0; i < 200; i++) {
    const room = ROOMS.corner(variant);
    const eye = { x: room.spawn.x, y: cs2.eyeStand, z: room.spawn.z };
    for (const spot of room.enemySpots) {
      count++;
      const pts = [spot.pos, { ...spot.pos, y: 0.1 }];
      if (pts.some((p) => lineOfSight(eye, p, room.boxes))) ok = false;
      if (spot.pos.x < -19 || spot.pos.x > 19 || spot.pos.z < -17 || spot.pos.z > 11) ok = false;
    }
  }
  a(ok && count >= 200, `sala ${variant}: o jogador nasce escondido de todos os inimigos (${count} sorteios) e eles ficam dentro da sala`);
}
{
  // Saindo da quina, o jogador passa a ver o inimigo.
  const room = ROOMS.corner('short');
  const spot = room.enemySpots[0];
  const out = { x: 3, y: cs2.eyeStand, z: room.spawn.z };
  a(lineOfSight(out, spot.pos, room.boxes), 'sala: saindo da quina para a direita, o inimigo aparece');
}

// ---------- Correções da revisão ----------
for (const profile of [cs2, val]) {
  // Girar a rodinha sem parar (um clique a cada 20 ms) tem que pular várias vezes, não só uma.
  const k = createKeyState();
  const p = new Player(profile, [], { x: 0, z: 0, yaw: 0 });
  let jumps = 0, wasGround = true, nextNotch = 0;
  for (let t = 0; t < 3000; t += 1000 / 60) {
    while (nextNotch <= t) { wheelJump(k, nextNotch); nextNotch += 20; }
    p.update(1 / 60, inputFromKeys(k, { crouch: 'ControlLeft' }, 0, t));
    if (wasGround && !p.body.onGround) jumps++;
    wasGround = p.body.onGround;
  }
  a(jumps >= 3, `${profile.id}: girando a rodinha, pula ${jumps} vezes em 3 s`);
}
{
  // A câmera é suavizada entre os passos de 128 Hz (telas de 144/240 Hz).
  const p = new Player(cs2, [], { x: 0, z: 0, yaw: 0 });
  p.body.vel.z = -cs2.runSpeed;
  const W = input({ forward: 1 });
  p.update(1 / 128, W);
  const z0 = p.renderEye.z;
  p.update(1 / 512, W);
  const z1 = p.renderEye.z;
  p.update(1 / 512, W);
  const z2 = p.renderEye.z;
  a(z1 < z0 && z2 < z1, `câmera suavizada: anda mesmo em quadros sem passo de física (${z0.toFixed(4)} → ${z1.toFixed(4)} → ${z2.toFixed(4)})`);
}
{
  const pv = new Player(val, [], { x: 0, z: 0, yaw: 0 });
  a(pv.formatSpeed(1.485) === '1.5 m/s', 'Valorant: velocidade com uma casa decimal (limite de precisão é 1,485 m/s)');
  const pc = new Player(cs2, [], { x: 0, z: 0, yaw: 0 });
  a(pc.formatSpeed(73.4) === '73 u/s', 'CS2: velocidade em u/s inteiros');
}

console.log('movement: tudo ok');
