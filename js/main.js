import * as THREE from 'three';
import { GAMES, degreesPerCount, cmPer360 } from './sensitivity.js';
import { FlickMode } from './modes/flick.js';
import { TrackingMode } from './modes/tracking.js';
import { HeadshotMode } from './modes/headshot.js';
import { ReactionMode } from './modes/reaction.js';
import { loadHistory, saveSession, compareStep, worstTechnique, MODE_METRICS } from './stats.js';
import { initProgress, openProgress } from './progress.js';
import { parseCrosshairCode } from './crosshair/index.js';
import { drawCrosshair, defaultSpec } from './crosshair/draw.js';
import { CounterStrafeMode } from './modes/movement/counterstrafe.js';
import { PeekMode } from './modes/movement/peek.js';
import { WidePeekMode } from './modes/movement/widepeek.js';
import { JiggleMode } from './modes/movement/jiggle.js';
import { CrouchPeekMode } from './modes/movement/crouchpeek.js';
import { BhopMode } from './modes/movement/bhop.js';
import { FLOOR_Y } from './modes/movement/base.js';
import { Player } from './movement/player.js';
import { profileFor } from './movement/profiles.js';
import { createKeyState, keyDown, keyUp, releaseAll, wheelJump, inputFromKeys } from './movement/input.js';
import { enterFullscreenWithKeyLock, exitFullscreen } from './movement/fullscreen.js';
import { openTuningPanel } from './movement/tuning.js';

// ?ajuste na URL: painel para calibrar o movimento. Os perfis ajustados valem para a sessão toda.
const TUNING = new URLSearchParams(location.search).has('ajuste');
const tunedProfiles = TUNING ? { cs2: profileFor('cs2'), valorant: profileFor('valorant') } : null;
const movementProfile = (game) => (tunedProfiles ? tunedProfiles[game] : profileFor(game));

const MODES = {
  flick: FlickMode, tracking: TrackingMode, headshot: HeadshotMode, reaction: ReactionMode,
  counterstrafe: CounterStrafeMode, peek: PeekMode, jiggle: JiggleMode, widepeek: WidePeekMode, crouchpeek: CrouchPeekMode, bhop: BhopMode,
};
const ROUND_SECONDS = 60;            // um modo sozinho
const ROUTINE = ['flick', 'tracking', 'headshot', 'reaction'];
const ROUTINE_STEP_SECONDS = 75;     // 4 × 75 s = 5 min de aquecimento
const MOVE_ROUTINE = ['counterstrafe', 'peek', 'jiggle', 'widepeek', 'crouchpeek', 'bhop']; // 6 × 75 s ≈ 7,5 min
const INTERLUDE_SECONDS = 3;         // contagem entre as etapas da rotina
const $ = (id) => document.getElementById(id);

// ---------- Configuração (salva no navegador) ----------
const SETTINGS_KEY = 'aim-warmup:settings';
const settings = Object.assign({ game: 'cs2', sens: GAMES.cs2.defaultSens, dpi: 800, crosshairCode: '', valorantHeight: 1080, crouchKey: 'ControlLeft' },
  JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));

function readSettings() {
  settings.game = $('cfg-game').value;
  settings.sens = parseFloat($('cfg-sens').value) || GAMES[settings.game].defaultSens;
  settings.dpi = parseInt($('cfg-dpi').value, 10) || 800;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  const cm = cmPer360(settings.game, settings.sens, settings.dpi);
  $('cfg-info').textContent =
    `${degreesPerCount(settings.game, settings.sens).toFixed(4)}° por contagem · ${cm.toFixed(1)} cm/360° · eDPI ${Math.round(settings.sens * settings.dpi)}`;
}

$('cfg-game').value = settings.game;
$('cfg-sens').value = settings.sens;
$('cfg-dpi').value = settings.dpi;
$('cfg-game').addEventListener('change', () => {
  $('cfg-sens').value = GAMES[$('cfg-game').value].defaultSens;
  readSettings();
  if (TUNING) openTuningPanel(tunedProfiles[settings.game]);
});
['cfg-sens', 'cfg-dpi'].forEach((id) => $(id).addEventListener('input', readSettings));
readSettings();

// ---------- Mira (código do CS2 ou do Valorant) ----------
// A mira é desenhada num canvas 2D por cima do jogo. A escala usa a altura da
// janela, a mesma referência do FOV vertical, então mira e alvos ficam na
// mesma proporção que no jogo.
let crosshairSpec = null; // null = mira padrão
try {
  crosshairSpec = settings.crosshairCode ? parseCrosshairCode(settings.crosshairCode) : null;
} catch {
  settings.crosshairCode = ''; // código salvo estragado: volta à mira padrão
}

function currentSpec() { return crosshairSpec || defaultSpec(window.innerHeight); }

function paintCrosshair(target, cssW, cssH) {
  const dpr = window.devicePixelRatio || 1;
  target.width = Math.round(cssW * dpr);
  target.height = Math.round(cssH * dpr);
  const g = target.getContext('2d');
  g.clearRect(0, 0, target.width, target.height);
  // Base da escala: altura da janela do jogo em pixels do dispositivo (também na prévia).
  drawCrosshair(g, currentSpec(), Math.floor(target.width / 2), Math.floor(target.height / 2),
    window.innerHeight * dpr, settings.valorantHeight);
}

function renderCrosshairs() {
  paintCrosshair($('crosshair'), window.innerWidth, window.innerHeight);
  const prev = $('xhair-preview');
  paintCrosshair(prev, prev.clientWidth || 160, prev.clientHeight || 90);
}

function crosshairStatus(text, isError = false) {
  $('cfg-xhair-info').textContent = text;
  $('cfg-xhair-info').classList.toggle('error', isError);
}

function describeCrosshair() {
  $('cfg-valres-wrap').hidden = crosshairSpec?.game !== 'valorant';
  $('xhair-summary').textContent = { cs2: 'do CS2', valorant: 'do Valorant' }[crosshairSpec?.game] || 'padrão';
  if (!crosshairSpec) return crosshairStatus('Usando a mira padrão.');
  if (crosshairSpec.game === 'cs2') {
    return crosshairStatus(`Mira do CS2 importada. Ela mantém a proporção da tela (código feito para ${crosshairSpec.refHeight} px de altura).`);
  }
  crosshairStatus('Mira do Valorant importada. Escolha a resolução que você usa lá: o Valorant não aumenta a mira em telas maiores.');
}

function applyCrosshairCode() {
  const code = $('cfg-xhair').value.trim();
  if (!code) {
    crosshairSpec = null;
    settings.crosshairCode = '';
  } else {
    try {
      crosshairSpec = parseCrosshairCode(code);
      settings.crosshairCode = code;
    } catch (err) {
      crosshairStatus(err.message, true); // código inválido: mantém a mira que estava
      return;
    }
  }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  describeCrosshair();
  renderCrosshairs();
}

$('cfg-xhair').value = settings.crosshairCode;
$('cfg-valres').value = String(settings.valorantHeight);
if ($('cfg-valres').value === '') { settings.valorantHeight = 1080; $('cfg-valres').value = '1080'; }
$('cfg-xhair').addEventListener('input', applyCrosshairCode);
$('cfg-valres').addEventListener('change', () => {
  settings.valorantHeight = parseInt($('cfg-valres').value, 10) || 1080;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  renderCrosshairs();
});
$('xhair-box').addEventListener('toggle', renderCrosshairs); // a prévia só tem tamanho com a seção aberta
$('btn-xhair-reset').addEventListener('click', () => { $('cfg-xhair').value = ''; applyCrosshairCode(); });
describeCrosshair();

// ---------- Abas do menu (Mira / Movimentação) e tecla de agachar ----------
function showTab(tab) {
  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
  const pane = document.querySelector(`[data-pane=${tab}]`);
  if (!pane.querySelector('input[name=mode]:checked')) pane.querySelector('input[name=mode]').checked = true;
}
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('cfg-crouch').value = settings.crouchKey;
if (!$('cfg-crouch').value) { settings.crouchKey = 'ControlLeft'; $('cfg-crouch').value = 'ControlLeft'; }
$('cfg-crouch').addEventListener('change', () => {
  settings.crouchKey = $('cfg-crouch').value;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
});

// ---------- Cena 3D ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1f26);
const camera = new THREE.PerspectiveCamera(GAMES[settings.game].verticalFov, 1, 0.05, 200);
camera.rotation.order = 'YXZ'; // giro horizontal (yaw) antes do vertical (pitch), como num FPS

function buildRoom() {
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(40, 16, 30),
    new THREE.MeshStandardMaterial({ color: 0x3a4250, side: THREE.BackSide, roughness: 0.95 }),
  );
  room.position.set(0, 5, -3);
  scene.add(room);
  const grid = new THREE.GridHelper(40, 40, 0x56606e, 0x47505c);
  grid.position.y = -2.99;
  scene.add(grid);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(3, 10, 6);
  scene.add(sun);
}
buildRoom();

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderCrosshairs();
}
window.addEventListener('resize', resize);
resize();

// ---------- Mouse ----------
let yaw = 0, pitch = 0;
const MAX_PITCH = THREE.MathUtils.degToRad(89);
let rawInput = false;
let testMode = false;

document.addEventListener('mousemove', (e) => {
  // Só gira a câmera com o mouse travado, para o movimento até o botão não contar.
  if ((state !== 'playing' && state !== 'interlude') || (document.pointerLockElement !== canvas && !testMode)) return;
  const rad = THREE.MathUtils.degToRad(degreesPerCount(settings.game, settings.sens));
  yaw -= e.movementX * rad;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * rad, -MAX_PITCH, MAX_PITCH);
});

async function lockPointer() {
  try {
    // unadjustedMovement desliga a aceleração do sistema e entrega contagens "cruas" do mouse.
    await canvas.requestPointerLock({ unadjustedMovement: true });
    rawInput = true;
  } catch {
    rawInput = false;
    try { await canvas.requestPointerLock(); } catch { /* recusado: tratado abaixo */ }
  }
  $('raw-warning').hidden = rawInput;
  // O Chrome pode recusar o travamento logo depois de entrar em tela cheia (o clique já foi usado).
  // Aí o mouse fica solto e a câmera não gira: pede um clique na tela, que trava de novo.
  if (!document.pointerLockElement && !testMode && (state === 'playing' || state === 'interlude')) {
    ctx.message(LOCK_HINT);
  }
}

const LOCK_HINT = 'Clique para travar o mouse';
const needsLock = () => !document.pointerLockElement && !testMode && (state === 'playing' || state === 'interlude');

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    if ($('center-msg').textContent === LOCK_HINT) ctx.message('');
    return;
  }
  releaseAll(keys);
  if (state === 'playing' || state === 'interlude') pause();
});

// ---------- Teclado (modos de movimento) ----------
const keys = createKeyState();
let player = null;
// Atalhos do navegador que atrapalham (Ctrl+S salvar, Ctrl+D favoritos...). Ctrl+W só a trava de teclado segura.
const BLOCK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'Space']);
const playingMovement = () => player && (state === 'playing' || state === 'interlude');
const isMovementKey = (key) => Boolean(MODES[key].usesMovement);

document.addEventListener('keydown', (e) => {
  if (!playingMovement()) return;
  if (BLOCK.has(e.code) || e.ctrlKey) e.preventDefault();
  if (e.code === 'Escape') { if (document.pointerLockElement) document.exitPointerLock(); else pause(); return; }
  keyDown(keys, e.code);
});
document.addEventListener('keyup', (e) => keyUp(keys, e.code));
window.addEventListener('blur', () => releaseAll(keys));
canvas.addEventListener('wheel', (e) => {
  if (!playingMovement()) return;
  e.preventDefault();
  wheelJump(keys);
}, { passive: false });

// ---------- Fluxo do jogo ----------
// Uma "sessão" é uma fila de etapas: um modo sozinho (60 s) ou a rotina de
// aquecimento, que encadeia os 4 modos sem soltar o mouse entre eles.
let state = 'menu'; // menu | playing | interlude | paused | results | progress
let mode = null;
let queue = [];     // etapas que ainda faltam: [{ key, seconds }]
let done = [];      // resultados das etapas terminadas: [{ name, results, metrics }]
let timeLeft = 0;
let interludeLeft = 0;
let pausedFrom = 'playing';
let currentStep = null;
let sessionKind = 'flick';
const raycaster = new THREE.Raycaster();
const CENTER = new THREE.Vector2(0, 0);

let flashTimer = null;
const ctx = {
  camera,
  player: null,
  aimRay() { raycaster.setFromCamera(CENTER, camera); return raycaster; },
  message(text) { $('center-msg').textContent = text; $('center-msg').className = ''; },
  /** Aviso rápido no centro (some sozinho). */
  flash(text, kind = 'ok') {
    $('center-msg').textContent = text;
    $('center-msg').className = kind;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => ctx.message(''), 900);
  },
};

function show(panelId) {
  ['menu', 'pause', 'results', 'progress'].forEach((id) => $(id).classList.toggle('hidden', id !== panelId));
  $('crosshair').classList.toggle('hidden', Boolean(panelId)); // mira só durante o jogo
  $('hud').classList.toggle('hidden', panelId === 'menu' || panelId === 'results' || panelId === 'progress');
}

function buildQueue(choice) {
  if (choice === 'routine') return ROUTINE.map((key) => ({ key, seconds: ROUTINE_STEP_SECONDS }));
  if (choice === 'moveroutine') return MOVE_ROUTINE.map((key) => ({ key, seconds: ROUTINE_STEP_SECONDS }));
  return [{ key: choice, seconds: ROUND_SECONDS }];
}

/** Tela cheia + trava de teclado, e só depois trava o mouse (fazer os dois juntos gasta o clique e o mouse não trava). */
async function enterMovementScreen() {
  const { keyLock } = await enterFullscreenWithKeyLock();
  $('key-warning').classList.toggle('hidden', keyLock || settings.crouchKey !== 'ControlLeft');
}

async function startSession() {
  readSettings();
  camera.fov = GAMES[settings.game].verticalFov;
  camera.updateProjectionMatrix();
  sessionKind = document.querySelector('input[name=mode]:checked').value;
  queue = buildQueue(sessionKind);
  done = [];
  yaw = 0; pitch = THREE.MathUtils.degToRad(2);
  show(null);
  $('key-warning').classList.add('hidden');
  nextStep();
  // Tela cheia + trava de teclado para Ctrl+W (agachar + andar) não fechar a aba.
  if (queue.some((step) => isMovementKey(step.key)) || player) await enterMovementScreen();
  lockPointer();
}

function nextStep() {
  if (mode) { mode.dispose(scene); mode = null; }
  const step = queue.shift();
  currentStep = step;
  mode = new MODES[step.key]();
  setupPlayer();
  timeLeft = step.seconds;
  $('hud-mode').textContent = mode.name;
  if (done.length) {
    // Na rotina: pausa curta com contagem antes da próxima etapa.
    state = 'interlude';
    interludeLeft = INTERLUDE_SECONDS;
  } else {
    beginStep();
  }
}

/** Modos de movimento ganham um jogador; os de mira voltam à câmera parada na origem. */
function setupPlayer() {
  releaseAll(keys);
  if (mode.usesMovement) {
    player = new Player(movementProfile(settings.game), mode.collisionBoxes, mode.spawn);
    yaw = mode.spawn.yaw; pitch = 0;
  } else {
    player = null;
  }
  ctx.player = player;
  placeCamera();
  $('hud-speed-wrap').classList.toggle('hidden', !player);
}

function placeCamera() {
  if (!player) { camera.position.set(0, 0, 0); return; }
  const eye = player.renderEye;
  camera.position.set(eye.x, eye.y + FLOOR_Y, eye.z);
}

function beginStep() {
  ctx.message('');
  mode.start(scene, ctx);
  state = 'playing';
}

function endStep() {
  done.push({ key: currentStep.key, name: mode.name, seconds: currentStep.seconds, results: mode.results(), metrics: mode.metrics() });
  ctx.message('');
  if (queue.length) nextStep(); else finish();
}

function pause() { pausedFrom = state; state = 'paused'; show('pause'); }
async function resume() {
  state = pausedFrom;
  show(null);
  if (player) await enterMovementScreen(); // saiu da tela cheia: volta (a trava de teclado só vale nela)
  lockPointer();
}

function finish() {
  state = 'results';
  if (mode) { mode.dispose(scene); mode = null; }
  if (document.pointerLockElement) document.exitPointerLock();
  exitFullscreen();
  // Compara com o histórico anterior e só depois salva esta sessão.
  const previous = loadHistory();
  const comparisons = done.map((step) => compareStep(previous, step, settings.game));
  saveSession({
    date: new Date().toISOString(),
    game: settings.game,
    sens: settings.sens,
    kind: sessionKind,
    steps: done.map(({ key, name, seconds, metrics }) => ({ key, name, seconds, metrics })),
  });

  const dl = $('results-list');
  dl.innerHTML = '';
  done.forEach((step, i) => {
    if (done.length > 1) dl.insertAdjacentHTML('beforeend', `<dt class="group">${step.name}</dt><dd></dd>`);
    const badge = compareBadge(step.key, comparisons[i]);
    if (badge) dl.insertAdjacentHTML('beforeend', badge);
    for (const [k, v] of Object.entries(step.results)) {
      dl.insertAdjacentHTML('beforeend', `<dt>${k}</dt><dd>${v}</dd>`);
    }
  });
  // Aquecimento de movimento: destaca a técnica que ficou mais abaixo da sua média.
  const worst = worstTechnique(comparisons.map((c, i) => (c ? { key: done[i].key, vsAvg: c.vsAvg } : null)));
  if (worst && done.length > 1) {
    const i = done.findIndex((d) => d.key === worst);
    const pctTxt = `−${Math.abs(comparisons[i].vsAvg * 100).toFixed(0)}%`;
    dl.insertAdjacentHTML('afterbegin', `<dt class="worst">Pior técnica hoje: ${done[i].name}</dt><dd class="worst">${pctTxt} vs. sua média</dd>`);
  }
  $('results-title').textContent = done.length > 1 ? 'Aquecimento concluído' : `Resultado: ${done[0].name}`;
  show('results');
}

function compareBadge(key, c) {
  if (!c) return '';
  const m = MODE_METRICS[key];
  const value = `${m.format(c.value)}${m.unit}`;
  if (c.first) return `<dt class="badge">${m.label}: ${value}</dt><dd class="badge">primeira vez</dd>`;
  if (c.isRecord) return `<dt class="badge record">🏆 Novo recorde: ${m.label}</dt><dd class="badge record">${value}</dd>`;
  if (c.vsAvg == null) return '';
  const pctTxt = `${c.vsAvg >= 0 ? '+' : '−'}${Math.abs(c.vsAvg * 100).toFixed(0)}%`;
  const cls = c.vsAvg >= 0 ? 'up' : 'down';
  return `<dt class="badge">${m.label}: ${value}</dt><dd class="badge ${cls}">${pctTxt} vs. sua média recente</dd>`;
}

function showProgress() {
  state = 'progress';
  show('progress');
  openProgress(settings.game);
}

function toMenu() {
  state = 'menu';
  ctx.message('');
  if (mode) { mode.dispose(scene); mode = null; }
  player = null; ctx.player = null;
  exitFullscreen();
  show('menu');
}

function shoot() {
  if (state !== 'playing' || !mode) return false;
  return mode.shoot(ctx.aimRay(), ctx);
}

canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  if (needsLock()) { lockPointer(); return; } // mouse solto: este clique só trava, não atira
  shoot();
});
$('btn-start').addEventListener('click', startSession);
$('btn-again').addEventListener('click', startSession);
$('btn-resume').addEventListener('click', resume);
$('btn-quit').addEventListener('click', toMenu);
$('btn-menu').addEventListener('click', toMenu);
$('btn-progress').addEventListener('click', showProgress);
$('btn-results-progress').addEventListener('click', showProgress);
$('btn-progress-back').addEventListener('click', toMenu);
initProgress();

// ---------- Loop ----------
const clock = new THREE.Clock();
function frame() {
  const dt = clock.getDelta();
  camera.rotation.set(pitch, yaw, 0);
  if (state === 'interlude') {
    interludeLeft -= dt;
    ctx.message(`Próximo: ${mode.name} em ${Math.max(1, Math.ceil(interludeLeft))}`);
    if (interludeLeft <= 0) beginStep();
  } else if (state === 'playing' && mode) {
    timeLeft -= dt;
    if (player) {
      ctx.input = inputFromKeys(keys, { crouch: settings.crouchKey }, yaw);
      player.update(dt, ctx.input);
      placeCamera();
      const info = player.shotInfo();
      $('hud-speed').textContent = player.formatSpeed(info.speed);
      $('hud-speed').classList.toggle('accurate', info.accurate);
    }
    mode.update(Math.min(dt, 0.25), ctx); // mesmo limite da física
    $('hud-time').textContent = Math.max(0, Math.ceil(timeLeft));
    $('hud-score').textContent = mode.score;
    $('hud-acc').textContent = mode.accuracy == null ? '–' : `${Math.round(mode.accuracy * 100)}%`;
    if (timeLeft <= 0) endStep();
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
show('menu');
if (TUNING) openTuningPanel(tunedProfiles[settings.game]);
frame();

// Gancho para testes automatizados.
window.__aim = {
  get state() { return state; },
  get mode() { return mode; },
  get player() { return player; },
  get done() { return done; },
  pressKey(code) { keyDown(keys, code); },
  releaseKey(code) { keyUp(keys, code); },
  camera, ctx, startSession, shoot, endStep, showProgress,
  skipInterlude() { if (state === 'interlude') interludeLeft = 0; },
  enableTestMode() { testMode = true; },
  aimAt(v) {
    const d = new THREE.Vector3().subVectors(v, camera.position).normalize();
    yaw = Math.atan2(-d.x, -d.z);
    pitch = Math.asin(d.y);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
  },
};
