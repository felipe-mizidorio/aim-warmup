// Sensitivity conversion to match the camera rotation of CS2, Valorant and
// Rainbow Six Siege.
//
// The three games turn the camera a fixed number of degrees per mouse "count" (each
// small step reported by the mouse sensor), multiplied by the sensitivity:
//   CS2:      0.022° per count × sensitivity  (default m_yaw)
//   Valorant: 0.07°  per count × sensitivity
//   Siege:    0.00573° per count × sensitivity (0.0001 radian, with the default
//             MouseSensitivityMultiplierUnit of 0.02 in GameSettings.ini)
// Hence Valorant = CS2 / 3.18.
//
// Mouse DPI is not part of the conversion: it is the same mouse in both places, so
// the number of counts per centimeter is the same. It is only used to show cm/360°.

export const GAMES = {
  cs2: {
    label: 'Counter-Strike 2',
    yaw: 0.022,
    // CS2 uses a fixed 90° horizontal FOV at 4:3, which is ~73.74° vertical.
    verticalFov: 73.74,
    defaultSens: 1.5,
  },
  valorant: {
    label: 'Valorant',
    yaw: 0.07,
    // Valorant uses 103° horizontal at 16:9, which is ~70.53° vertical.
    verticalFov: 70.53,
    defaultSens: 0.4,
  },
  r6: {
    label: 'Rainbow Six Siege',
    yaw: 0.0001 * (180 / Math.PI),
    // In Siege the FOV is a player option, from 60 to 90, and it is already vertical.
    verticalFov: 90,
    fovRange: [60, 90],
    defaultSens: 6,
  },
};

/**
 * Vertical camera FOV, in degrees. `chosenFov` only matters in games where the
 * player picks the FOV (Siege); in the others the FOV is fixed.
 */
export function verticalFov(game, chosenFov) {
  const { fovRange, verticalFov: standard } = GAMES[game];
  if (!fovRange || !Number.isFinite(chosenFov)) return standard;
  return Math.min(fovRange[1], Math.max(fovRange[0], chosenFov));
}

/** Degrees of rotation per mouse count. */
export function degreesPerCount(game, sens) {
  const g = GAMES[game];
  if (!g) throw new Error(`Unknown game: ${game}`);
  return g.yaw * sens;
}

/** Converts a sensitivity from one game to another, keeping the same rotation. */
export function convertSens(fromGame, toGame, sens) {
  return (sens * GAMES[fromGame].yaw) / GAMES[toGame].yaw;
}

/** Centimeters of mouse travel for a full turn (360°). */
export function cmPer360(game, sens, dpi) {
  const counts = 360 / degreesPerCount(game, sens);
  return (counts / dpi) * 2.54;
}
