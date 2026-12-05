// Tela cheia + trava de teclado (Keyboard Lock API, Chrome/Edge).
// Sem a trava, o navegador não deixa a página segurar Ctrl+W (fecha a aba).

const LOCKED_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'Space', 'ControlLeft', 'ShiftLeft'];

export async function enterFullscreenWithKeyLock() {
  let fullscreen = Boolean(document.fullscreenElement);
  let keyLock = false;
  try {
    if (!fullscreen) { await document.documentElement.requestFullscreen(); fullscreen = true; }
  } catch { /* recusado ou sem suporte */ }
  try {
    if (fullscreen && navigator.keyboard?.lock) { await navigator.keyboard.lock(LOCKED_KEYS); keyLock = true; }
  } catch { /* sem suporte */ }
  return { fullscreen, keyLock };
}

export function exitFullscreen() {
  try { navigator.keyboard?.unlock?.(); } catch { /* nada */ }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
