// Leitor do código de mira do Valorant (Configurações > Mira > Importar).
//
// O código é uma lista "chave;valor" separada por ponto e vírgula, começando
// pela versão ("0"). Seções: P = mira principal, A = mira ao mirar (ADS),
// S = ponto da luneta. Só aparece o que difere do padrão do jogo.
// Usamos só a seção P (o jogo não tem ADS nem luneta).
//
// Chaves da seção P usadas aqui:
//   c  cor (0-7 = cores prontas, 8 = personalizada em u)   u  cor hex RRGGBB[AA]
//   h  contorno ligado    t  espessura do contorno    o  opacidade do contorno
//   d  ponto central      z  tamanho do ponto         a  opacidade do ponto
//   0b/1b  mostrar linhas internas/externas
//   0t/1t  espessura   0l/1l  comprimento   0o/1o  distância do centro
//   0a/1a  opacidade   0g/1g  comprimento vertical separado   0v/1v  comprimento vertical
// O Valorant desenha a mira em pixels fixos: ela não acompanha a resolução.

const COLORS = [
  [255, 255, 255], // 0 branco
  [0, 255, 0],     // 1 verde
  [127, 255, 0],   // 2 verde-amarelado
  [223, 255, 0],   // 3 amarelo-esverdeado
  [255, 255, 0],   // 4 amarelo
  [0, 255, 255],   // 5 ciano
  [255, 0, 255],   // 6 rosa
  [255, 0, 0],     // 7 vermelho
];

const DEFAULTS = {
  c: 0, u: null, h: 1, t: 1, o: 0.5, d: 0, z: 2, a: 1,
  '0b': 1, '0t': 2, '0l': 6, '0v': null, '0g': 0, '0o': 3, '0a': 0.8,
  '1b': 1, '1t': 2, '1l': 2, '1v': null, '1g': 0, '1o': 10, '1a': 0.35,
};

const SECTIONS = new Set(['P', 'A', 'S']);
const INVALID = 'Código do Valorant inválido.';

/** Lê um código de mira do Valorant e devolve o modelo comum de mira. */
export function parseValorant(code) {
  const parts = String(code).trim().replace(/^["']|["']$/g, '').trim().split(';');
  if (parts[0] !== '0') throw new Error(INVALID);

  const v = { ...DEFAULTS };
  let section = null;
  for (let i = 1; i < parts.length; ) {
    const key = parts[i];
    if (key === '') { i++; continue; } // ";" no fim
    if (SECTIONS.has(key)) { section = key; i++; continue; }
    if (i + 1 >= parts.length) throw new Error(INVALID);
    const raw = parts[i + 1];
    i += 2;
    if (section !== 'P' || !(key in DEFAULTS)) continue; // geral, ADS, luneta ou chave que não desenhamos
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
    refHeight: null, // vem da resolução que o usuário informa
    style: 'cross',
    tStyle: false,
    color,
    alpha: 1,
    outline: { mode: v.h ? 'full' : 'none', thickness: v.t, alpha: v.o, color: [0, 0, 0] },
    dot: { enabled: Boolean(v.d), size: v.z, alpha: v.a },
    lines,
  };
}
