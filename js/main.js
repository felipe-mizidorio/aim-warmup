import * as THREE from 'three';
import { GAMES, degreesPerCount, cmPer360, verticalFov } from './sensitivity.js';
import { FlickMode } from './modes/flick.js';
import { TrackingMode } from './modes/tracking.js';
import { HeadshotMode } from './modes/headshot.js';
import { ReactionMode } from './modes/reaction.js';
import { loadHistory, saveSession, compareStep, MODE_METRICS } from './stats.js';
import { initProgress, openProgress } from './progress.js';
import { parseCrosshairCode } from './crosshair/index.js';
import { drawCrosshair, defaultSpec } from './crosshair/draw.js';
import { Sound } from './audio.js';
import { storageKey } from './storage.js';
import { LEVELS, levelKey, levelParams } from './difficulty.js';

const MODES = { flick: FlickMode, tracking: TrackingMode, headshot: HeadshotMode, reaction: ReactionMode };
const ROUND_SECONDS = 60; // a single mode
const ROUTINE = ['flick', 'tracking', 'headshot', 'reaction'];
const ROUTINE_STEP_SECONDS = 75; // 4 × 75 s = 5 min warm-up
const INTERLUDE_SECONDS = 3; // countdown between routine steps
const $ = (id) => document.getElementById(id);

// ---------- Settings (saved in the browser) ----------
const SETTINGS_KEY = storageKey('settings');
const settings = Object.assign(
  {
    game: 'cs2',
    sens: GAMES.cs2.defaultSens,
    dpi: 800,
    r6Fov: GAMES.r6.verticalFov,
    crosshairCode: '',
    valorantHeight: 1080,
  },
  JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'),
);
settings.level = levelKey(settings.level);

function readSettings() {
  settings.game = $('cfg-game').value;
  settings.sens = parseFloat($('cfg-sens').value) || GAMES[settings.game].defaultSens;
  settings.dpi = parseInt($('cfg-dpi').value, 10) || 800;
  settings.r6Fov = verticalFov('r6', parseFloat($('cfg-r6fov').value));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  $('cfg-r6-wrap').hidden = settings.game !== 'r6';
  const cm = cmPer360(settings.game, settings.sens, settings.dpi);
  $('cfg-info').textContent =
    `${degreesPerCount(settings.game, settings.sens).toFixed(4)}° por contagem · ${cm.toFixed(1)} cm/360° · eDPI ${Math.round(settings.sens * settings.dpi)}`;
}

$('cfg-game').value = settings.game;
$('cfg-sens').value = settings.sens;
$('cfg-dpi').value = settings.dpi;
$('cfg-r6fov').value = settings.r6Fov;
$('cfg-game').addEventListener('change', () => {
  $('cfg-sens').value = GAMES[$('cfg-game').value].defaultSens;
  readSettings();
});
['cfg-sens', 'cfg-dpi', 'cfg-r6fov'].forEach((id) => $(id).addEventListener('input', readSettings));
// When leaving the field, show the FOV actually in use (60 to 90).
$('cfg-r6fov').addEventListener('change', () => {
  $('cfg-r6fov').value = settings.r6Fov;
});
readSettings();

// ---------- Difficulty level ----------
function describeLevel() {
  $('level-info').textContent = LEVELS[settings.level].summary;
}
document.querySelectorAll('input[name=level]').forEach((input) => {
  input.checked = input.value === settings.level;
  input.addEventListener('change', () => {
    settings.level = levelKey(input.value);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    describeLevel();
  });
});
describeLevel();

// ---------- Crosshair (CS2 or Valorant code) ----------
// The crosshair is drawn on a 2D canvas on top of the game. It is scaled by the
// window height, the same reference as the vertical FOV, so crosshair and
// targets keep the same proportions as in the real game.
let crosshairSpec = null; // null = default crosshair
try {
  crosshairSpec = settings.crosshairCode ? parseCrosshairCode(settings.crosshairCode) : null;
} catch {
  settings.crosshairCode = ''; // broken saved code: fall back to the default crosshair
}

function currentSpec() {
  return crosshairSpec || defaultSpec(window.innerHeight);
}

function paintCrosshair(target, cssW, cssH) {
  const dpr = window.devicePixelRatio || 1;
  target.width = Math.round(cssW * dpr);
  target.height = Math.round(cssH * dpr);
  const g = target.getContext('2d');
  g.clearRect(0, 0, target.width, target.height);
  // Scale reference: game window height in device pixels (also for the preview).
  drawCrosshair(
    g,
    currentSpec(),
    Math.floor(target.width / 2),
    Math.floor(target.height / 2),
    window.innerHeight * dpr,
    settings.valorantHeight,
  );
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
    return crosshairStatus(
      `Mira do CS2 importada. Ela mantém a proporção da tela (código feito para ${crosshairSpec.refHeight} px de altura).`,
    );
  }
  crosshairStatus(
    'Mira do Valorant importada. Escolha a resolução que você usa lá: o Valorant não aumenta a mira em telas maiores.',
  );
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
      crosshairStatus(err.message, true); // invalid code: keep the current crosshair
      return;
    }
  }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  describeCrosshair();
  renderCrosshairs();
}

$('cfg-xhair').value = settings.crosshairCode;
$('cfg-valres').value = String(settings.valorantHeight);
if ($('cfg-valres').value === '') {
  settings.valorantHeight = 1080;
  $('cfg-valres').value = '1080';
}
$('cfg-xhair').addEventListener('input', applyCrosshairCode);
$('cfg-valres').addEventListener('change', () => {
  settings.valorantHeight = parseInt($('cfg-valres').value, 10) || 1080;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  renderCrosshairs();
});
$('xhair-box').addEventListener('toggle', renderCrosshairs); // the preview only has a size while the section is open
$('btn-xhair-reset').addEventListener('click', () => {
  $('cfg-xhair').value = '';
  applyCrosshairCode();
});
describeCrosshair();

// ---------- Sound ----------
const sound = new Sound(settings.sound);
settings.sound = sound.settings;

function saveSound(changes) {
  sound.set(changes);
  settings.sound = sound.settings;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  describeSound();
}

function describeSound() {
  const s = sound.settings;
  $('cfg-volume').value = Math.round(s.volume * 100);
  $('cfg-volume-txt').textContent = `${Math.round(s.volume * 100)}%`;
  $('cfg-mute').checked = s.muted;
  $('cfg-snd-shot').checked = s.shot;
  $('cfg-snd-hit').checked = s.hit;
  $('sound-summary').textContent = s.muted || s.volume === 0 ? 'desligado' : `${Math.round(s.volume * 100)}%`;
  $('sound-box').classList.toggle('muted', s.muted);
}

$('cfg-volume').addEventListener('input', () => saveSound({ volume: $('cfg-volume').value / 100 }));
$('cfg-mute').addEventListener('change', () => saveSound({ muted: $('cfg-mute').checked }));
$('cfg-snd-shot').addEventListener('change', () => saveSound({ shot: $('cfg-snd-shot').checked }));
$('cfg-snd-hit').addEventListener('change', () => saveSound({ hit: $('cfg-snd-hit').checked }));
$('btn-sound-test').addEventListener('click', () => {
  sound.unlock();
  // Sample: shot + rising hits (combo), a headshot and a miss.
  const demo = [
    () => {
      sound.shot();
      sound.hit(1);
    },
    () => {
      sound.shot();
      sound.hit(2);
    },
    () => {
      sound.shot();
      sound.hit(3);
    },
    () => {
      sound.shot();
      sound.headshot(4);
    },
    () => {
      sound.shot();
      sound.miss();
    },
  ];
  demo.forEach((play, i) => setTimeout(play, i * 220));
});
// M toggles the sound, even while playing.
document.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
  saveSound({ muted: !sound.settings.muted });
});
describeSound();

// ---------- 3D scene ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1f26);
const camera = new THREE.PerspectiveCamera(verticalFov(settings.game, settings.r6Fov), 1, 0.05, 200);
camera.rotation.order = 'YXZ'; // yaw before pitch, as in an FPS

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
  const w = window.innerWidth,
    h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderCrosshairs();
}
window.addEventListener('resize', resize);
resize();

// ---------- Mouse ----------
let yaw = 0,
  pitch = 0;
const MAX_PITCH = THREE.MathUtils.degToRad(89);
let rawInput = false;
let testMode = false;

document.addEventListener('mousemove', (e) => {
  // Only turn the camera while the pointer is locked, so moving to the button does not count.
  if ((state !== 'playing' && state !== 'interlude') || (document.pointerLockElement !== canvas && !testMode)) return;
  const rad = THREE.MathUtils.degToRad(degreesPerCount(settings.game, settings.sens));
  yaw -= e.movementX * rad;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * rad, -MAX_PITCH, MAX_PITCH);
});

async function lockPointer() {
  try {
    // unadjustedMovement turns off OS acceleration and delivers raw mouse counts.
    await canvas.requestPointerLock({ unadjustedMovement: true });
    rawInput = true;
  } catch {
    rawInput = false;
    try {
      await canvas.requestPointerLock();
    } catch {
      /* no pointer lock (e.g. test browser) */
    }
  }
  $('raw-warning').hidden = rawInput;
}

document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && (state === 'playing' || state === 'interlude')) pause();
});

// ---------- Game flow ----------
// A "session" is a queue of steps: a single mode (60 s) or the warm-up
// routine, which chains the 4 modes without releasing the mouse in between.
let state = 'menu'; // menu | playing | interlude | paused | results | progress
let mode = null;
let queue = []; // remaining steps: [{ key, seconds }]
let done = []; // results of finished steps: [{ name, results, metrics }]
let timeLeft = 0;
let interludeLeft = 0;
let pausedFrom = 'playing';
let currentStep = null;
let sessionKind = 'flick';
let streak = 0; // consecutive hits (the hit pitch rises with each one)
let lastBeep = 0; // last countdown number that already beeped
const raycaster = new THREE.Raycaster();
const CENTER = new THREE.Vector2(0, 0);

const ctx = {
  camera,
  aimRay() {
    raycaster.setFromCamera(CENTER, camera);
    return raycaster;
  },
  message(text) {
    $('center-msg').textContent = text;
  },
};

function show(panelId) {
  ['menu', 'pause', 'results', 'progress'].forEach((id) => $(id).classList.toggle('hidden', id !== panelId));
  $('crosshair').classList.toggle('hidden', Boolean(panelId)); // crosshair only while playing
  $('hud').classList.toggle('hidden', panelId === 'menu' || panelId === 'results' || panelId === 'progress');
}

function buildQueue(choice) {
  if (choice === 'routine') return ROUTINE.map((key) => ({ key, seconds: ROUTINE_STEP_SECONDS }));
  return [{ key: choice, seconds: ROUND_SECONDS }];
}

function startSession() {
  readSettings();
  camera.fov = verticalFov(settings.game, settings.r6Fov);
  camera.updateProjectionMatrix();
  sessionKind = document.querySelector('input[name=mode]:checked').value;
  queue = buildQueue(sessionKind);
  done = [];
  sound.unlock(); // browsers only allow audio from within a click
  yaw = 0;
  pitch = THREE.MathUtils.degToRad(2);
  show(null);
  lockPointer();
  nextStep();
}

function nextStep() {
  if (mode) {
    mode.dispose(scene);
    mode = null;
  }
  const step = queue.shift();
  currentStep = step;
  mode = new MODES[step.key](levelParams(settings.level, step.key));
  timeLeft = step.seconds;
  $('hud-mode').textContent = `${mode.name} · ${LEVELS[settings.level].label}`;
  if (done.length) {
    // Routine: short countdown before the next step.
    state = 'interlude';
    interludeLeft = INTERLUDE_SECONDS;
    lastBeep = 0;
  } else {
    beginStep();
  }
}

function beginStep() {
  ctx.message('');
  mode.start(scene, ctx);
  state = 'playing';
  streak = 0;
  lastBeep = 0;
  sound.beep(true);
}

function endStep() {
  done.push({
    key: currentStep.key,
    name: mode.name,
    seconds: currentStep.seconds,
    results: mode.results(),
    metrics: mode.metrics(),
  });
  ctx.message('');
  if (queue.length) nextStep();
  else finish();
}

function pause() {
  pausedFrom = state;
  state = 'paused';
  show('pause');
}
function resume() {
  state = pausedFrom;
  show(null);
  lockPointer();
}

function finish() {
  state = 'results';
  sound.end();
  if (mode) {
    mode.dispose(scene);
    mode = null;
  }
  if (document.pointerLockElement) document.exitPointerLock();
  // Compare with the previous history first, then save this session.
  const previous = loadHistory();
  const comparisons = done.map((step) => compareStep(previous, step, settings.level));
  saveSession({
    date: new Date().toISOString(),
    game: settings.game,
    sens: settings.sens,
    level: settings.level,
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
  const level = LEVELS[settings.level].label;
  $('results-title').textContent =
    done.length > 1 ? `Aquecimento concluído (${level})` : `Resultado: ${done[0].name} (${level})`;
  show('results');
}

function compareBadge(key, c) {
  if (!c) return '';
  const m = MODE_METRICS[key];
  const value = `${m.format(c.value)}${m.unit}`;
  if (c.first) return `<dt class="badge">${m.label}: ${value}</dt><dd class="badge">primeira vez neste nível</dd>`;
  if (c.isRecord)
    return `<dt class="badge record">🏆 Novo recorde: ${m.label}</dt><dd class="badge record">${value}</dd>`;
  if (c.vsAvg == null) return '';
  const pctTxt = `${c.vsAvg >= 0 ? '+' : '−'}${Math.abs(c.vsAvg * 100).toFixed(0)}%`;
  const cls = c.vsAvg >= 0 ? 'up' : 'down';
  return `<dt class="badge">${m.label}: ${value}</dt><dd class="badge ${cls}">${pctTxt} vs. sua média recente</dd>`;
}

function showProgress() {
  state = 'progress';
  show('progress');
  openProgress(settings.level);
}

function toMenu() {
  state = 'menu';
  ctx.message('');
  if (mode) {
    mode.dispose(scene);
    mode = null;
  }
  show('menu');
}

function shoot() {
  if (state !== 'playing' || !mode) return false;
  mode.lastShot = null;
  const hit = mode.shoot(ctx.aimRay(), ctx);
  playShotSound(mode.lastShot || (hit ? 'hit' : 'miss'));
  return hit;
}

function playShotSound(kind) {
  if (kind === 'none') return; // Tracking: clicking does nothing
  sound.shot();
  if (kind === 'hit' || kind === 'head') {
    streak++;
    if (kind === 'head') sound.headshot(streak);
    else sound.hit(streak);
    return;
  }
  streak = 0;
  if (kind === 'body') sound.body();
  else if (kind === 'early') sound.early();
  else sound.miss();
}

/** Beeps once per countdown number (3, 2, 1). */
function countdownBeep(secondsLeft) {
  const n = Math.ceil(secondsLeft);
  if (n >= 1 && n <= 3 && n !== lastBeep) {
    lastBeep = n;
    sound.beep();
  }
}

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) shoot();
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
    countdownBeep(interludeLeft);
    if (interludeLeft <= 0) beginStep();
  } else if (state === 'playing' && mode) {
    timeLeft -= dt;
    mode.update(dt, ctx);
    $('hud-time').textContent = Math.max(0, Math.ceil(timeLeft));
    if (timeLeft > 0) countdownBeep(timeLeft); // last 3 seconds of the step
    $('hud-score').textContent = mode.score;
    $('hud-acc').textContent = mode.accuracy == null ? '–' : `${Math.round(mode.accuracy * 100)}%`;
    if (timeLeft <= 0) endStep();
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
show('menu');
frame();

// Hook for automated tests.
window.__aim = {
  get state() {
    return state;
  },
  get mode() {
    return mode;
  },
  camera,
  ctx,
  startSession,
  shoot,
  endStep,
  showProgress,
  sound,
  get streak() {
    return streak;
  },
  get level() {
    return settings.level;
  },
  skipInterlude() {
    if (state === 'interlude') interludeLeft = 0;
  },
  enableTestMode() {
    testMode = true;
  },
  aimAt(v) {
    const d = new THREE.Vector3().subVectors(v, camera.position).normalize();
    yaw = Math.atan2(-d.x, -d.z);
    pitch = Math.asin(d.y);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
  },
};
