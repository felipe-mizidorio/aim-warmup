// Estado do teclado → input de movimento. Sem DOM: o main.js repassa os eventos.

const WHEEL_PULSE_MS = 50;

export const createKeyState = () => ({ down: new Set(), wheelJumpUntil: 0 });
export const keyDown = (state, code) => { state.down.add(code); };
export const keyUp = (state, code) => { state.down.delete(code); };
/** Solta tudo (perda de foco, pausa): evita tecla "presa" ao voltar. */
export const releaseAll = (state) => { state.down.clear(); state.wheelJumpUntil = 0; };
/** Rodinha do mouse: um pulso curto de pulo (muita gente pula na rodinha). */
export const wheelJump = (state, nowMs) => { state.wheelJumpUntil = nowMs + WHEEL_PULSE_MS; };

/** Teclas opostas se anulam (é isso que o counter-strafe usa). */
export function inputFromKeys(state, binds, yaw, nowMs) {
  const d = state.down;
  return {
    forward: (d.has('KeyW') ? 1 : 0) - (d.has('KeyS') ? 1 : 0),
    right: (d.has('KeyD') ? 1 : 0) - (d.has('KeyA') ? 1 : 0),
    walk: d.has('ShiftLeft') || d.has('ShiftRight'),
    crouch: d.has(binds.crouch),
    jump: d.has('Space') || nowMs < state.wheelJumpUntil,
    yaw,
  };
}
