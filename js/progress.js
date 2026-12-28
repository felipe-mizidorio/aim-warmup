import { loadHistory, clearHistory, stepsForMode, summarize, sessionLevel, MODE_METRICS } from './stats.js';
import { DEFAULT_LEVEL, levelKey } from './difficulty.js';
import { GAMES } from './sensitivity.js';

// Progress screen: a line chart per mode with its main metric over the sessions,
// a summary (best, recent average) and a table of the latest sessions.
// Everything is filtered by difficulty level, to compare like with like.

const $ = (id) => document.getElementById(id);
const LINE = '#3fb950'; // checked for contrast against the dark panel surface
const GRID = 'rgba(139,148,158,.18)';
const AXIS_TEXT = '#8b949e';
const SURFACE = '#0d1117';

let currentKey = 'flick';
let currentLevel = DEFAULT_LEVEL;
let points = [];
let hoverIndex = -1;

const fmtDate = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Opens the screen at the level selected in the menu. */
export function openProgress(level) {
  currentLevel = levelKey(level);
  $('progress-level').value = currentLevel;
  render();
}

export function initProgress() {
  $('progress-mode').addEventListener('change', (e) => {
    currentKey = e.target.value;
    render();
  });
  $('progress-level').addEventListener('change', (e) => {
    currentLevel = levelKey(e.target.value);
    render();
  });
  const canvas = $('progress-chart');
  canvas.addEventListener('mousemove', (e) => {
    const i = nearestIndex(canvas, e.offsetX);
    if (i !== hoverIndex) {
      hoverIndex = i;
      draw();
    }
  });
  canvas.addEventListener('mouseleave', () => {
    hoverIndex = -1;
    draw();
  });
  window.addEventListener('resize', () => {
    if (!$('progress').classList.contains('hidden')) draw();
  });

  // Clearing asks for confirmation with a second click (no alert dialogs).
  const btn = $('btn-clear-history');
  let armed = null;
  btn.addEventListener('click', () => {
    if (!armed) {
      btn.textContent = 'Clique de novo para confirmar';
      armed = setTimeout(() => {
        armed = null;
        btn.textContent = 'Apagar histórico';
      }, 3000);
      return;
    }
    clearTimeout(armed);
    armed = null;
    btn.textContent = 'Apagar histórico';
    clearHistory();
    render();
  });
}

function render() {
  const history = loadHistory();
  const m = MODE_METRICS[currentKey];
  points = stepsForMode(history, currentKey, currentLevel);
  hoverIndex = -1;

  $('progress-sessions').textContent = history.filter((s) => sessionLevel(s) === currentLevel).length;
  const s = summarize(points, currentKey);
  $('progress-metric').textContent = `${m.label}${m.higherIsBetter ? ' (maior é melhor)' : ' (menor é melhor)'}`;
  $('progress-best').textContent = s.best == null ? '–' : m.format(s.best) + m.unit;
  $('progress-avg').textContent = s.recentAvg == null ? '–' : m.format(s.recentAvg) + m.unit;
  $('progress-count').textContent = s.count;
  $('progress-empty').hidden = points.length > 0;
  $('progress-chart').hidden = points.length === 0;

  const rows = points
    .slice(-10)
    .reverse()
    .map(
      (p) =>
        `<tr><td>${fmtDateTime(p.date)}</td><td>${GAMES[p.game]?.label ?? '–'}</td>` +
        `<td>${p.kind === 'routine' ? 'Aquecimento' : 'Modo sozinho'}</td><td class="num">${m.format(p.value)}${m.unit}</td></tr>`,
    );
  $('progress-table').innerHTML = rows.length
    ? `<thead><tr><th>Quando</th><th>Jogo</th><th>Sessão</th><th class="num">${m.label}</th></tr></thead><tbody>${rows.join('')}</tbody>`
    : '';
  draw();
}

// ---------- Chart (2D canvas, no libraries) ----------
const PAD = { top: 16, right: 16, bottom: 26, left: 44 };

function layout(canvas) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const values = points.map((p) => p.value);
  let min = Math.min(...values),
    max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min = Math.max(0, min - span * 0.1);
  max += span * 0.1;
  const x = (i) =>
    PAD.left +
    (points.length === 1 ? (w - PAD.left - PAD.right) / 2 : (i / (points.length - 1)) * (w - PAD.left - PAD.right));
  const y = (v) => PAD.top + (1 - (v - min) / (max - min)) * (h - PAD.top - PAD.bottom);
  return { w, h, min, max, x, y };
}

function nearestIndex(canvas, px) {
  if (!points.length) return -1;
  const { x } = layout(canvas);
  let best = 0;
  for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
  return best;
}

function niceTicks(min, max, count = 4) {
  const step = Math.pow(10, Math.floor(Math.log10((max - min) / count)));
  const err = (max - min) / count / step;
  const nice = step * (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1);
  const ticks = [];
  for (let v = Math.ceil(min / nice) * nice; v <= max + 1e-9; v += nice) ticks.push(v);
  return ticks;
}

function draw() {
  const canvas = $('progress-chart');
  if (!points.length || canvas.hidden) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = layout(canvas);
  const m = MODE_METRICS[currentKey];

  g.clearRect(0, 0, L.w, L.h);
  g.font = '12px system-ui, sans-serif';

  // Grid and Y axis (kept in the background)
  g.strokeStyle = GRID;
  g.fillStyle = AXIS_TEXT;
  g.lineWidth = 1;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  for (const t of niceTicks(L.min, L.max)) {
    const yy = Math.round(L.y(t)) + 0.5;
    g.beginPath();
    g.moveTo(PAD.left, yy);
    g.lineTo(L.w - PAD.right, yy);
    g.stroke();
    g.fillText(m.format(t), PAD.left - 8, yy);
  }
  // X axis: only the first and last dates
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillText(fmtDate(points[0].date), PAD.left, L.h - PAD.bottom + 8);
  if (points.length > 1) {
    g.textAlign = 'right';
    g.fillText(fmtDate(points[points.length - 1].date), L.w - PAD.right, L.h - PAD.bottom + 8);
  }

  // Line (2 px) and markers (8 px, with a ring in the surface color)
  g.strokeStyle = LINE;
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(L.x(i), L.y(p.value)) : g.moveTo(L.x(i), L.y(p.value))));
  g.stroke();
  const showAllMarkers = points.length <= 30;
  points.forEach((p, i) => {
    if (!showAllMarkers && i !== hoverIndex && i !== points.length - 1) return;
    g.beginPath();
    g.arc(L.x(i), L.y(p.value), i === hoverIndex ? 6 : 4, 0, Math.PI * 2);
    g.fillStyle = LINE;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = SURFACE;
    g.stroke();
  });

  // Hover tooltip: vertical line + box with date and value
  if (hoverIndex >= 0) {
    const p = points[hoverIndex];
    const hx = L.x(hoverIndex);
    g.strokeStyle = 'rgba(230,237,243,.35)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(hx + 0.5, PAD.top);
    g.lineTo(hx + 0.5, L.h - PAD.bottom);
    g.stroke();
    const lines = [fmtDateTime(p.date), `${m.format(p.value)}${m.unit}`];
    g.font = '12px system-ui, sans-serif';
    const tw = Math.max(...lines.map((t) => g.measureText(t).width)) + 16;
    const th = 40;
    let bx = hx + 10;
    if (bx + tw > L.w - 4) bx = hx - 10 - tw;
    const by = PAD.top + 4;
    g.fillStyle = '#161b22';
    g.strokeStyle = '#30363d';
    g.beginPath();
    g.roundRect(bx, by, tw, th, 6);
    g.fill();
    g.stroke();
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = AXIS_TEXT;
    g.fillText(lines[0], bx + 8, by + 6);
    g.fillStyle = '#e6edf3';
    g.font = '600 12px system-ui, sans-serif';
    g.fillText(lines[1], bx + 8, by + 22);
  }
}
