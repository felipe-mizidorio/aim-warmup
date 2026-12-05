// Estado do teclado → input de movimento. Sem DOM: o main.js repassa os eventos.

export const createKeyState = () => ({ down: new Set(), wheelNotches: 0 });
export const keyDown = (state, code) => { state.down.add(code); };
export const keyUp = (state, code) => { state.down.delete(code); };
/** Solta tudo (perda de foco, pausa): evita tecla "presa" ao voltar. */
export const releaseAll = (state) => { state.down.clear(); state.wheelNotches = 0; };
/** Rodinha do mouse: cada clique é um aperto de pulo (muita gente pula na rodinha, girando sem parar). */
export const wheelJump = (state) => { state.wheelNotches++; };

/**
 * Teclas opostas se anulam (é isso que o counter-strafe usa).
 * `jumpPress` = houve clique da rodinha desde a última leitura (consumido aqui).
 */
export function inputFromKeys(state, binds, yaw) {
  const d = state.down;
  const jumpPress = state.wheelNotches > 0;
  state.wheelNotches = 0;
  return {
    forward: (d.has('KeyW') ? 1 : 0) - (d.has('KeyS') ? 1 : 0),
    right: (d.has('KeyD') ? 1 : 0) - (d.has('KeyA') ? 1 : 0),
    walk: d.has('ShiftLeft') || d.has('ShiftRight'),
    crouch: d.has(binds.crouch),
    jump: d.has('Space'),
    jumpPress,
    yaw,
  };
}
