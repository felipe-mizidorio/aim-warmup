// Valorant crosshair code parser (Settings > Crosshair > Import).
//
// The code is a semicolon-separated "key;value" list that starts with the version
// ("0"). Sections: P = primary crosshair, A = aim down sights (ADS), S = sniper
// scope dot. Only values that differ from the game defaults are present.
// We only use section P (this game has no ADS or scope).
//
// Section P keys used here:
//   c  color (0-7 = presets, 8 = custom, in u)   u  hex color RRGGBB[AA]
//   h  outline enabled    t  outline thickness    o  outline opacity
//   d  center dot         z  dot size             a  dot opacity
//   0b/1b  show inner/outer lines
//   0t/1t  thickness   0l/1l  length   0o/1o  distance from the center
//   0a/1a  opacity     0g/1g  separate vertical length   0v/1v  vertical length
// Valorant draws the crosshair in fixed pixels: it does not follow the resolution.

const COLORS = [
  [255, 255, 255], // 0 white
  [0, 255, 0], // 1 green
  [127, 255, 0], // 2 yellow green
  [223, 255, 0], // 3 green yellow
  [255, 255, 0], // 4 yellow
  [0, 255, 255], // 5 cyan
  [255, 0, 255], // 6 pink
  [255, 0, 0], // 7 red
];

const DEFAULTS = {
  c: 0,
  u: null,
  h: 1,
  t: 1,
  o: 0.5,
  d: 0,
  z: 2,
  a: 1,
  '0b': 1,
  '0t': 2,
  '0l': 6,
  '0v': null,
  '0g': 0,
  '0o': 3,
  '0a': 0.8,
  '1b': 1,
  '1t': 2,
  '1l': 2,
  '1v': null,
  '1g': 0,
  '1o': 10,
  '1a': 0.35,
};

const SECTIONS = new Set(['P', 'A', 'S']);
const INVALID = 'Código do Valorant inválido.';

/** Parses a Valorant crosshair code into the common crosshair model. */
export function parseValorant(code) {
  const parts = String(code)
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim()
    .split(';');
  if (parts[0] !== '0') throw new Error(INVALID);

  const v = { ...DEFAULTS };
  let section = null;
  for (let i = 1; i < parts.length;) {
    const key = parts[i];
    if (key === '') {
      i++;
      continue;
    } // trailing ";"
    if (SECTIONS.has(key)) {
      section = key;
      i++;
      continue;
    }
    if (i + 1 >= parts.length) throw new Error(INVALID);
    const raw = parts[i + 1];
    i += 2;
    if (section !== 'P' || !(key in DEFAULTS)) continue; // general, ADS, scope or a key we do not draw
    if (key === 'u') {
      if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(raw)) throw new Error(INVALID);
      v.u = raw;
    } else {
      const n = Number(raw);
      if (raw === '' || !Number.isFinite(n)) throw new Error(INVALID);
      v[key] = n;
    }
  }

  let color = COLORS[v.c] || COLORS[0];
  if (v.c === 8) {
    color = v.u ? [0, 2, 4].map((k) => parseInt(v.u.slice(k, k + 2), 16)) : COLORS[0];
  }

  const line = (p) => {
    const length = v[`${p}l`];
    const vLength = v[`${p}g`] && v[`${p}v`] != null ? v[`${p}v`] : length;
    return { thickness: v[`${p}t`], length, vLength, offset: v[`${p}o`], alpha: v[`${p}a`] };
  };
  const lines = [];
  if (v['0b']) lines.push(line('0'));
  if (v['1b']) lines.push(line('1'));

  return {
    game: 'valorant',
    refHeight: null, // comes from the resolution the user selects
    style: 'cross',
    tStyle: false,
    color,
    alpha: 1,
    outline: { mode: v.h ? 'full' : 'none', thickness: v.t, alpha: v.o, color: [0, 0, 0] },
    dot: { enabled: Boolean(v.d), size: v.z, alpha: v.a },
    lines,
  };
}
