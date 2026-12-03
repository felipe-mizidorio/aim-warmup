// Conversão de sensibilidade para igualar o giro de câmera do CS2 e do Valorant.
//
// Os dois jogos giram a câmera um número fixo de graus por "contagem" do mouse
// (cada pequeno passo que o sensor do mouse reporta), multiplicado pela sensibilidade:
//   CS2:      0,022° por contagem × sensibilidade  (m_yaw padrão)
//   Valorant: 0,07°  por contagem × sensibilidade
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
};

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
