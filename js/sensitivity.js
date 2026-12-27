// Conversão de sensibilidade para igualar o giro de câmera do CS2, do Valorant e do
// Rainbow Six Siege.
//
// Os três jogos giram a câmera um número fixo de graus por "contagem" do mouse
// (cada pequeno passo que o sensor do mouse reporta), multiplicado pela sensibilidade:
//   CS2:      0,022° por contagem × sensibilidade  (m_yaw padrão)
//   Valorant: 0,07°  por contagem × sensibilidade
//   Siege:    0,00573° por contagem × sensibilidade (0,0001 radiano, com o
//             MouseSensitivityMultiplierUnit padrão de 0,02 no GameSettings.ini)
// Por isso Valorant = CS2 / 3,18.
//
// O DPI do mouse não entra na conta: é o mesmo mouse no jogo e aqui, então o
// número de contagens por centímetro é igual. Ele só serve para mostrar cm/360°.

export const GAMES = {
  cs2: {
    label: 'Counter-Strike 2',
    yaw: 0.022,
    // CS2 usa FOV fixo de 90° horizontal em 4:3, o que dá ~73,74° vertical.
    verticalFov: 73.74,
    defaultSens: 1.5,
  },
  valorant: {
    label: 'Valorant',
    yaw: 0.07,
    // Valorant usa 103° horizontal em 16:9, o que dá ~70,53° vertical.
    verticalFov: 70.53,
    defaultSens: 0.4,
  },
  r6: {
    label: 'Rainbow Six Siege',
    yaw: 0.0001 * (180 / Math.PI),
    // No Siege o FOV é uma opção do jogador, de 60 a 90, e já é o vertical.
    verticalFov: 90,
    fovRange: [60, 90],
    defaultSens: 6,
  },
};

/**
 * FOV vertical da câmera, em graus. `chosenFov` só conta nos jogos em que o
 * jogador escolhe o FOV (Siege); nos outros o FOV é fixo.
 */
export function verticalFov(game, chosenFov) {
  const { fovRange, verticalFov: standard } = GAMES[game];
  if (!fovRange || !Number.isFinite(chosenFov)) return standard;
  return Math.min(fovRange[1], Math.max(fovRange[0], chosenFov));
}

/** Graus de rotação por contagem do mouse. */
export function degreesPerCount(game, sens) {
  const g = GAMES[game];
  if (!g) throw new Error(`Jogo desconhecido: ${game}`);
  return g.yaw * sens;
}

/** Converte a sensibilidade de um jogo para outro mantendo o mesmo giro. */
export function convertSens(fromGame, toGame, sens) {
  return (sens * GAMES[fromGame].yaw) / GAMES[toGame].yaw;
}

/** Centímetros de mouse para uma volta completa (360°). */
export function cmPer360(game, sens, dpi) {
  const counts = 360 / degreesPerCount(game, sens);
  return (counts / dpi) * 2.54;
}
