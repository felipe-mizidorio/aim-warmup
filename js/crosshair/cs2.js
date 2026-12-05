// Leitor do código de mira do CS2, usando a biblioteca csgo-sharecode (MIT).
//
// Desde a atualização de 23/09/2026 o CS2 mede a mira em pixels na altura de
// tela em que ela foi criada (screenHeight, guardada no próprio código) e
// reescala proporcionalmente em outras resoluções. Por isso não precisamos
// perguntar a resolução do usuário: basta manter a proporção da tela.
//
// Formatos aceitos: "cs2-v1" (código CS..., atual) e "legacy-v3"/"legacy-v4"
// (código CSGO-... gerado pelo CS2 em setembro de 2026). Códigos do CS:GO
// (legacy-v1) usavam outra escala e o próprio CS2 não aceita mais.
import { decodeCrosshairShareCode } from '../../vendor/csgo-sharecode/index.js';

// 0 Dynamic Cross, 1 Dynamic Circle, 2 Dynamic Cross (Legacy), 3 Static Circle,
// 4 Static Cross, 5 Static Cross (Shot Feedback), 6 Dot Only, 7 Dynamic Quad,
// 8 Static Square, 9 Static Quad
const STYLES = ['cross', 'circle', 'cross', 'circle', 'cross', 'cross', 'dot', 'quad', 'square', 'quad'];

/** Lê um código de mira do CS2 e devolve o modelo comum de mira. */
export function parseCs2(code) {
  const clean = String(code).trim().replace(/^["']|["']$/g, '').trim();
  let x;
  try {
    x = decodeCrosshairShareCode(clean);
  } catch {
    throw new Error('Código do CS2 inválido.');
  }
  if (x.format === 'legacy-v1') {
    throw new Error('Esse código é do CS:GO antigo, que o CS2 não aceita mais. Gere um código novo no CS2.');
  }

  let outlineMode = x.outlineMode;
  if (outlineMode === undefined) outlineMode = x.outlineEnabled ? 1 : 0; // legacy-v3
  const hasOutlineColor = x.outlineRed !== undefined;

  return {
    game: 'cs2',
    refHeight: x.screenHeight,
    style: STYLES[x.style] || 'cross',
    tStyle: x.tStyleEnabled,
    color: [x.red, x.green, x.blue],
    alpha: x.alpha / 255,
    outline: {
      mode: ['none', 'full', 'half'][outlineMode] || 'none',
      thickness: 1, // o contorno do CS2 tem sempre 1 pixel
      alpha: hasOutlineColor ? x.outlineAlpha / 255 : 1,
      color: hasOutlineColor ? [x.outlineRed, x.outlineGreen, x.outlineBlue] : [0, 0, 0],
    },
    // O ponto central não tem tamanho próprio: usa a espessura das barras.
    dot: { enabled: x.centerDotEnabled, size: x.thickness, alpha: 1 },
    lines: [{ thickness: x.thickness, length: x.length, vLength: x.length, offset: x.gap, alpha: 1 }],
  };
}
