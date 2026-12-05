# Importar mira — plano de implementação

> Executado em sessão única (sem subagentes). Checkboxes para acompanhar.

**Goal:** colar código de mira do CS2 ou do Valorant e desenhar a mesma mira no jogo.
**Architecture:** decodificadores (CS2 via biblioteca, Valorant próprio) produzem um
modelo comum `CrosshairSpec`; `layout()` transforma em retângulos em pixels do
dispositivo; um canvas 2D por cima do jogo desenha. Menu ganha campo, prévia e reset.
**Tech Stack:** JS puro (ES modules), canvas 2D, `csgo-sharecode` 7.0.1 vendorizado, testes Node `.mjs`.
**Spec:** `docs/superpowers/specs/2026-12-04-importar-mira-design.md`

## Global Constraints
- Sem build step: arquivos servidos como estão; bibliotecas em `vendor/`.
- Textos de interface em português.
- Configuração salva em `localStorage` na chave existente `aim-warmup:settings`.

## Review Focus
- Código colado com espaços/quebras de linha ou aspas: deve funcionar (trim, remover aspas).
- Código inválido ou de CS:GO antigo: mensagem clara, mira atual não muda.
- Valorant com cor `c;8` sem `u`: usa branco; `u` com 6 ou 8 dígitos hex.
- Janela muito pequena/grande: escala nunca deixa espessura 0 se o valor original > 0.
- Configuração salva corrompida: volta à mira padrão sem quebrar o menu.

---

### Task 1: Modelo comum + leitor do Valorant
**Files:** Create `js/crosshair/valorant.js`, `tests/crosshair.test.mjs`
**Produces:**
- `parseValorant(code: string) -> CrosshairSpec`, lança `Error` com mensagem em português se inválido.
- `CrosshairSpec = { game:'valorant'|'cs2', refHeight:number|null, color:[r,g,b], alpha:0-1,
  outline:{ mode:'none'|'full'|'half', thickness, alpha, color:[r,g,b] },
  dot:{ enabled, size, alpha }, lines:[{ thickness, length, vLength, offset, alpha }], tStyle, style:'cross'|'circle'|'square'|'quad'|'dot' }`
  (`refHeight` null no Valorant: vem da resolução informada).
- Padrões Valorant: cor branca; contorno on, t=1, o=0.5; ponto off, z=2, a=1;
  internas on t=2 l=6 o=3 a=0.8; externas on t=2 l=2 o=10 a=0.35.
- Cores c: 0 branco, 1 verde 00FF00, 2 amarelo-verde 7FFF00, 3 verde-amarelo DFFF00,
  4 amarelo FFFF00, 5 ciano 00FFFF, 6 rosa FF00FF, 7 vermelho FF0000, 8 custom `u`.
- Tests: `0;P;c;5;h;0;0l;4;0o;2;0a;1;0f;0;1b;0` → ciano, sem contorno, 1 linha l4 o2 a1;
  `0` → padrão; `0;P;c;8;u;FF8000FF;d;1;z;3` → cor custom e ponto 3; seção `A`/`S` ignorada;
  lixo → erro; `0g;1;0v;9` → comprimento vertical separado.

### Task 2: CS2 via biblioteca
**Files:** Create `vendor/csgo-sharecode/*` (dist + LICENSE), `js/crosshair/cs2.js`; Modify `tests/crosshair.test.mjs`
**Produces:** `parseCs2(code) -> CrosshairSpec` (refHeight = screenHeight; contorno 1px;
ponto = espessura; estilos 3/1→circle, 8→square, 7/9→quad, 6→dot, resto→cross; legacy-v1 → erro "código do CS:GO").
- Test: código de exemplo do README da biblioteca decodifica; código `encodeCrosshair` de um objeto conhecido volta igual.

### Task 3: Detecção + layout em pixels
**Files:** Create `js/crosshair/index.js`; Modify tests
**Produces:** `parseCrosshairCode(code) -> CrosshairSpec` (detecta pelo prefixo `CS`/`CSGO-` vs `0;`/número);
`layout(spec, viewportHeightPx, valorantHeight) -> { rects:[{x,y,w,h,color,alpha}] }` relativo ao centro,
escala = viewportHeightPx / (spec.refHeight ?? valorantHeight), cada medida arredondada com mínimo 1 se > 0.
- Tests: Valorant 1080 em janela 1080 → escala 1; em 2160 → dobra; CS2 screenHeight 768 em 1536 → dobra; T sem barra de cima.

### Task 4: Desenho, menu, prévia, salvar
**Files:** Modify `index.html`, `css/style.css`, `js/main.js`; Create `js/crosshair/draw.js`
- `drawCrosshair(ctx2d, spec, cx, cy, viewportHeightPx, valorantHeight)`.
- Canvas `#crosshair` substitui a div; prévia `#xhair-preview` no menu.
- Campos: textarea `cfg-xhair`, número `cfg-val-height` (só com código Valorant), botão "Mira padrão", mensagem de status.
- Mira padrão atual (verde 14×2) continua quando não há código.

### Task 5: Verificar no navegador, README, PR
- Playwright: colar códigos de cada jogo, conferir prévia e mira em jogo (screenshot).
- README: seção "Mira".
