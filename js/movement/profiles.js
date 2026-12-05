// Perfis de movimento: um por jogo. Tudo em metros e segundos.
//
// CS2 segue o motor Source (valores dos cvars do jogo, convertidos de unidades
// para metros: 1 unidade = 2,54 cm). Valorant usa as medições de parada que a
// Riot publicou (Phantom, saindo de corrida). Os valores marcados "calibrar"
// são pontos de partida: Felipe ajusta jogando, com o painel ?ajuste.

const U = 0.0254; // metros por unidade do CS2

const CS2 = {
  id: 'cs2',
  model: 'source',
  runSpeed: 215 * U,              // AK-47
  walkFactor: 0.52,               // Shift
  crouchFactor: 0.34,             // Ctrl
  accurateSpeed: 0.34 * 215 * U,  // rifle fica preciso abaixo de 34% da velocidade máxima
  accelerate: 5.5,                // sv_accelerate
  friction: 5.2,                  // sv_friction
  stopSpeed: 80 * U,              // sv_stopspeed
  airAccelerate: 12,              // sv_airaccelerate
  airSpeedCap: 30 * U,            // limite de ganho por passo no ar (motor Source)
  groundAccel: null, brakeCurve: null, counterCurve: null, airControl: null,
  gravity: 800 * U,               // sv_gravity
  jumpSpeed: 301.993 * U,         // impulso do pulo (~57 u de altura)
  landingSpeedFactor: 0.8,        // perda ao aterrissar (stamina) — calibrar
  halfWidth: 16 * U,
  standHeight: 72 * U,
  crouchHeight: 54 * U,
  eyeStand: 64 * U,
  eyeCrouch: 46 * U,
  crouchTime: 0.11,               // calibrar
};

const VALORANT = {
  id: 'valorant',
  model: 'valorant',
  runSpeed: 5.4,                  // correndo com rifle (Vandal/Phantom); 6,75 m/s é com faca
  walkFactor: 0.56,               // calibrar
  crouchFactor: 0.5,              // calibrar
  accurateSpeed: 1.485,           // "zona morta" do rifle (27,5% da corrida, desde o patch 3.0)
  accelerate: null, friction: null, stopSpeed: null, airAccelerate: null, airSpeedCap: null,
  groundAccel: 40,                // calibrar
  // Pontos [fração da velocidade, segundos desde que soltou] medidos pela Riot.
  brakeCurve: [[1, 0], [0.61, 0.065], [0.25, 0.110], [0, 0.170]],
  counterCurve: [[1, 0], [0.61, 0.055], [0.25, 0.104], [0, 0.160]],
  airControl: 2,                  // calibrar
  gravity: 20,                    // calibrar
  jumpSpeed: 6.5,                 // calibrar
  landingSpeedFactor: 1,
  halfWidth: 0.4,
  standHeight: 1.8,
  crouchHeight: 1.35,
  eyeStand: 1.62,
  eyeCrouch: 1.2,
  crouchTime: 0.1,                // calibrar
};

export const PROFILES = Object.freeze({ cs2: Object.freeze(CS2), valorant: Object.freeze(VALORANT) });

/** Cópia editável do perfil do jogo (o painel de ajuste mexe nela, não no original). */
export function profileFor(game) {
  return structuredClone(PROFILES[game] ?? PROFILES.cs2);
}
