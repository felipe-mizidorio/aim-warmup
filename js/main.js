import * as THREE from 'three';
import { GAMES, degreesPerCount, cmPer360 } from './sensitivity.js';
import { FlickMode } from './modes/flick.js';

const MODES = { flick: FlickMode };
const ROUND_SECONDS = 60;
const $ = (id) => document.getElementById(id);

// ---------- Configuração (salva no navegador) ----------
const SETTINGS_KEY = 'aim-warmup:settings';
const settings = Object.assign({ game: 'cs2', sens: GAMES.cs2.defaultSens, dpi: 800 },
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
});
['cfg-sens', 'cfg-dpi'].forEach((id) => $(id).addEventListener('input', readSettings));
readSettings();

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
  if (state !== 'playing' || (document.pointerLockElement !== canvas && !testMode)) return;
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
    try { await canvas.requestPointerLock(); } catch { /* sem pointer lock (ex.: navegador de teste) */ }
  }
  $('raw-warning').hidden = rawInput;
}

document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && state === 'playing') pause();
});

// ---------- Fluxo do jogo ----------
let state = 'menu'; // menu | playing | paused | results
let mode = null;
let timeLeft = ROUND_SECONDS;
const raycaster = new THREE.Raycaster();
const CENTER = new THREE.Vector2(0, 0);

function show(panelId) {
  ['menu', 'pause', 'results'].forEach((id) => $(id).classList.toggle('hidden', id !== panelId));
  $('hud').classList.toggle('hidden', panelId === 'menu');
}

function startRound() {
  readSettings();
  camera.fov = GAMES[settings.game].verticalFov;
  camera.updateProjectionMatrix();
  if (mode) mode.dispose(scene);
  const modeKey = document.querySelector('input[name=mode]:checked').value;
  mode = new MODES[modeKey]();
  mode.start(scene);
  yaw = 0; pitch = THREE.MathUtils.degToRad(2);
  timeLeft = ROUND_SECONDS;
  state = 'playing';
  show(null);
  lockPointer();
}

function pause() { state = 'paused'; show('pause'); }
function resume() { state = 'playing'; show(null); lockPointer(); }

function finish() {
  state = 'results';
  if (document.pointerLockElement) document.exitPointerLock();
  const dl = $('results-list');
  dl.innerHTML = '';
  for (const [k, v] of Object.entries(mode.results())) {
    dl.insertAdjacentHTML('beforeend', `<dt>${k}</dt><dd>${v}</dd>`);
  }
  show('results');
}

function toMenu() {
  state = 'menu';
  if (mode) { mode.dispose(scene); mode = null; }
  show('menu');
}

function shoot() {
  if (state !== 'playing' || !mode) return false;
  raycaster.setFromCamera(CENTER, camera);
  return mode.shoot(raycaster);
}

canvas.addEventListener('mousedown', (e) => { if (e.button === 0) shoot(); });
$('btn-start').addEventListener('click', startRound);
$('btn-again').addEventListener('click', startRound);
$('btn-resume').addEventListener('click', resume);
$('btn-quit').addEventListener('click', toMenu);
$('btn-menu').addEventListener('click', toMenu);

// ---------- Loop ----------
const clock = new THREE.Clock();
function frame() {
  const dt = clock.getDelta();
  camera.rotation.set(pitch, yaw, 0);
  if (state === 'playing' && mode) {
    timeLeft -= dt;
    mode.update(dt);
    $('hud-time').textContent = Math.max(0, Math.ceil(timeLeft));
    $('hud-score').textContent = mode.score;
    $('hud-acc').textContent = mode.accuracy == null ? '–' : `${Math.round(mode.accuracy * 100)}%`;
    if (timeLeft <= 0) finish();
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
show('menu');
frame();

// Gancho para testes automatizados.
window.__aim = {
  get state() { return state; },
  get mode() { return mode; },
  camera, startRound, shoot, finish,
  enableTestMode() { testMode = true; },
  aimAt(v) {
    const d = new THREE.Vector3().subVectors(v, camera.position).normalize();
    yaw = Math.atan2(-d.x, -d.z);
    pitch = Math.asin(d.y);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
  },
};
