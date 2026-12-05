# Treino de movimentação — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** seção "Movimentação" com 6 exercícios (counter-strafe, peek e atire, jiggle, wide, crouch, bunny hop) e aquecimento de movimento, com física que imita CS2 ou Valorant.
**Architecture:** física pura em `js/movement/` (sem Three.js, testável no Node) com um perfil por jogo; colisão contra caixas alinhadas aos eixos; salas e inimigos como dados. Cada exercício é um `Mode` com `usesMovement = true`; o `main.js` liga o jogador só nesses modos. Estatísticas dos modos de movimento separadas por jogo.
**Tech Stack:** JS puro (ES modules, sem build), Three.js já vendorizado, testes Node `.mjs` (`node tests/x.test.mjs`), Playwright para o teste no navegador.
**Spec:** `docs/superpowers/specs/2026-12-05-modo-movimentacao-design.md`

## Global Constraints
- Sem build step; nada novo em `vendor/`.
- Textos de interface em português; comentários de código em português (padrão do repo).
- Física em **metros** e segundos. Conversão do CS2: 1 unidade = 0,0254 m.
- Física em passo fixo de 1/128 s, independente do FPS.
- Modos de mira existentes não mudam de comportamento (câmera parada na origem).
- Histórico continua em `localStorage` na chave `aim-warmup:history`; sessões antigas continuam válidas.
- Cada exercício: 60 s sozinho, 75 s no aquecimento de movimento (os 6 em sequência).
- Inimigos: reação de 250 ms; tiro acima da velocidade de precisão nunca acerta.
- Salas genéricas (caixas cinzas). Nada que lembre mapas reais.

## Review Focus
- **Teclas presas ao perder o foco** (Alt+Tab, Esc, pausa): ao soltar o pointer lock ou `blur`, todas as teclas viram "soltas"; o jogador não continua andando ao voltar. Teste na Tarefa 3.
- **FPS muito alto ou muito baixo / quadro travado** (aba em segundo plano): o acumulador de passo fixo limita a 0,25 s por quadro; o jogador não atravessa paredes. Teste na Tarefa 3.
- **Trocar de jogo entre sessões:** recordes e médias de movimento não misturam CS2 e Valorant; os de mira continuam misturados. Teste na Tarefa 8.
- **Tela cheia/Keyboard Lock negados** (Firefox, usuário recusa): o jogo continua, mostra o aviso e respeita a tecla de agachar escolhida (C). Teste na Tarefa 4.
- **Histórico antigo sem os modos novos / sem `game`:** Progresso e "pior técnica do dia" não quebram (mostram "primeira vez" ou nada). Teste na Tarefa 8.

---

### Tarefa 1: Perfis e física de movimento (sem colisão)

**Files:** Create `js/movement/profiles.js`, `js/movement/physics.js`, `tests/movement.test.mjs`

**Interfaces — Produces:**
- `PROFILES = { cs2: Profile, valorant: Profile }` e `profileFor(game: 'cs2'|'valorant') -> Profile` (cópia, para o painel de ajuste mexer sem estragar o original).
- `Profile = { id, model: 'source'|'valorant', runSpeed, walkFactor, crouchFactor, accurateSpeed, accelerate, friction, stopSpeed, airAccelerate, airSpeedCap, groundAccel, brakeCurve, counterCurve, airControl, gravity, jumpSpeed, landingSpeedFactor, halfWidth, standHeight, crouchHeight, eyeStand, eyeCrouch, crouchTime }` (campos que um modelo não usa ficam `null`).
- `Body = { pos:{x,y,z}, vel:{x,y,z}, onGround:boolean, crouch:number /*0..1*/, jumpWasHeld:boolean, wasAirborne:boolean }`; `createBody(x=0, y=0, z=0) -> Body` (no chão).
- `MoveInput = { forward:-1|0|1, right:-1|0|1, walk:boolean, crouch:boolean, jump:boolean, yaw:number }` (yaw em radianos, mesmo sentido da câmera: frente = `(-sin yaw, 0, -cos yaw)`, direita = `(cos yaw, 0, -sin yaw)`).
- `applyMovement(body, input, profile, dt) -> void` atualiza só `vel`, `crouch`, `onGround` (pulo tira do chão), e gravidade no ar. Não move `pos`.
- `horizontalSpeed(body) -> number`; `maxSpeed(body, input, profile) -> number` (run × walk/crouch factor; agachado vence andar).
- `isAccurate(body, profile) -> boolean`: `onGround && horizontalSpeed <= profile.accurateSpeed`.

**Valores iniciais** (CS2 conferidos com o motor Source; os marcados *calibrar* são ajustados por Felipe na Tarefa 9):
- CS2: `model 'source'`, run 215 u/s (AK-47), walk 0,52, crouch 0,34, accurateSpeed = 0,34 × run, accelerate 5,5, friction 5,2, stopSpeed 80 u/s, airAccelerate 12, airSpeedCap 30 u/s, gravity 800 u/s², jumpSpeed 301,993 u/s, landingSpeedFactor 0,8 (*calibrar*), halfWidth 16 u, standHeight 72 u, crouchHeight 54 u, eyeStand 64 u, eyeCrouch 46 u, crouchTime 0,11 s (*calibrar*). Todos convertidos para metros no arquivo.
- Valorant: `model 'valorant'`, run 6,75 m/s, walk 0,56 (*calibrar*), crouch 0,5 (*calibrar*), accurateSpeed = 0,25 × run, groundAccel 40 m/s² (*calibrar*), `brakeCurve` = pontos (fração da velocidade, segundos) `[[1,0],[0.61,0.065],[0.25,0.110],[0,0.170]]` (medição da Riot, só soltando), `counterCurve` = `[[1,0],[0.61,0.055],[0.25,0.104],[0,0.160]]` (com counter-strafe), airControl 2 m/s² (*calibrar*), gravity 20 m/s² (*calibrar*), jumpSpeed 6,5 m/s (*calibrar*), landingSpeedFactor 1, halfWidth 0,4, standHeight 1,8, crouchHeight 1,35, eyeStand 1,62, eyeCrouch 1,2, crouchTime 0,1 (*calibrar*).

**Algoritmo (não é determinado pelos testes):**
- `source` no chão: atrito `control = max(speed, stopSpeed)`, `speed -= control·friction·dt` (mínimo 0); depois acelerar: `add = wishSpeed − vel·wishDir`; se `add > 0`, `vel += min(accelerate·runSpeed·dt, add)·wishDir`. Usa `runSpeed` (velocidade máxima da arma, como `sv_accelerate_use_weapon_speed` do CS2) e não `wishSpeed`: com `wishSpeed` o atrito vence a aceleração agachado e o jogador quase para.
- `source` no ar: igual ao acelerar, mas com `add = min(wishSpeed, airSpeedCap) − vel·wishDir` e `min(airAccelerate·runSpeed·dt, add)`. Sem atrito. (É isso que faz o W segurado atrapalhar o air strafe.)
- `valorant` no chão: a componente da velocidade fora da direção desejada freia seguindo `brakeCurve` (ou `counterCurve` se o input aponta contra a velocidade): a desaceleração na fração atual `f = speed/runSpeed` é a inclinação do trecho da curva que contém `f` (`Δf·runSpeed/Δt`). A medição da Riot não é linear nem exponencial, por isso a curva em tabela. Na direção desejada acelera a `groundAccel` até `wishSpeed`.
- `valorant` no ar: vira a velocidade para `wishDir` a no máximo `airControl` m/s², sem passar de `max(speed atual, wishSpeed)`; W não atrapalha.
- Pulo: só no chão, só na borda de apertar (`jump && !jumpWasHeld`), exceto pela rodinha (Tarefa 3 manda pulsos). Ao aterrissar (`wasAirborne` → chão), velocidade horizontal × `landingSpeedFactor`.

- [ ] **Passo 1: testes que falham** em `tests/movement.test.mjs` (mesmo estilo de `tests/stats.test.mjs`, helper `a(cond, msg)`; helper `simulate(body, input, profile, seconds)` que chama `applyMovement` a 1/128 s e soma `vel·dt` em `pos`):
  - CS2: parado + W por 1 s → `horizontalSpeed` entre 0,99 e 1,0 × 215 u/s.
  - CS2: de 215 u/s, só soltando a tecla, tempo até `isAccurate` entre 0,18 e 0,23 s; com counter-strafe (tecla oposta) entre 0,06 e 0,10 s.
  - CS2: Shift → velocidade final 0,52 × run (±1%); Ctrl → 0,34 × run (±1%) e `isAccurate` verdadeiro correndo agachado.
  - CS2: pulo parado → altura máxima entre 55 e 59 u (convertidos).
  - CS2 air strafe: começando no ar a 5,461 m/s, 1 s girando yaw a 180°/s só com A → velocidade > 7,0 m/s e maior que a mesma coisa com W+A.
  - Valorant: de run, só soltando, tempos até 61%, 25% e 0 de velocidade = 0,065 / 0,110 / 0,170 s (±0,01); com counter-strafe 0,055 / 0,104 / 0,160 s (±0,01).
  - Valorant: 1 s no ar girando 180°/s com W+A vs só A → velocidades a menos de 5% uma da outra.
  - `isAccurate` falso no ar mesmo com velocidade 0.
- [ ] **Passo 2:** `node tests/movement.test.mjs` → FALHOU (módulo não existe).
- [ ] **Passo 3:** implementar `profiles.js` e `physics.js` como acima.
- [ ] **Passo 4:** `node tests/movement.test.mjs` → todas as linhas `ok`.
- [ ] **Passo 5:** commit `Física de movimento com perfis do CS2 e do Valorant`.

### Tarefa 2: Colisão com caixas

**Files:** Create `js/movement/collision.js`; Modify `tests/movement.test.mjs`

**Interfaces — Produces:**
- `Box = { min:{x,y,z}, max:{x,y,z} }`; `box(cx, cz, w, d, h, y0 = 0) -> Box` (atalho: centro no chão, largura x, profundidade z, altura).
- `moveAndCollide(body, profile, dt, boxes: Box[]) -> void`: move `pos` por `vel·dt` eixo a eixo (Y, depois X, depois Z), zera a componente que bate; chão em y = 0 sempre existe; atualiza `onGround`. Altura atual do corpo = `lerp(standHeight, crouchHeight, crouch)`. Levantar com teto em cima não acontece (mantém `crouch`).
- `segmentHitsBox(a, b, box) -> boolean` e `lineOfSight(a, b, boxes) -> boolean` (método slab), usados pelos inimigos.

- [ ] **Passo 1: testes que falham:** andar contra uma parede para a 0 na parede sem atravessar, mesmo com dt de 0,25 s em passos de 1/128; deslizar ao longo da parede na diagonal mantém a componente paralela; cair em cima de caixa → `onGround` e `pos.y` = topo; agachado embaixo de caixa baixa não levanta; `lineOfSight` bloqueado por parede e livre ao lado dela.
- [ ] **Passo 2:** rodar → FALHOU.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar → `ok`.
- [ ] **Passo 5:** commit `Colisão do jogador com caixas`.

### Tarefa 3: Teclado e jogador

**Files:** Create `js/movement/input.js`, `js/movement/player.js`; Modify `tests/movement.test.mjs`

**Interfaces — Produces:**
- `createKeyState() -> { down:Set<string>, wheelJumpUntil:number }`; `keyDown(state, code)`, `keyUp(state, code)`, `releaseAll(state)`, `wheelJump(state, nowMs)` (pulso de 50 ms).
- `inputFromKeys(state, binds, yaw, nowMs) -> MoveInput`. `binds = { crouch: 'ControlLeft'|'KeyC' }`. W/S e A/D opostos se anulam (0) — é isso que o counter-strafe usa. Shift (`ShiftLeft`) = walk, Espaço ou pulso da rodinha = jump.
- `class Player { constructor(profile, boxes, spawn:{x,z,yaw}); update(frameDt, input) ; get eyePosition() -> {x,y,z}; body; profile; lastShot }` com acumulador de passo fixo 1/128 s e `frameDt` limitado a 0,25 s.
- `Player.shotInfo() -> { speed:number, accurate:boolean }` (velocidade horizontal em u/s no CS2, m/s no Valorant, para o HUD mostrar no número que o jogador conhece).

- [ ] **Passo 1: testes que falham:** A+D juntos → `right = 0`; `releaseAll` depois de W → input parado; pulso da rodinha dá `jump` por 50 ms; `Player.update(1.0, W)` anda a mesma distância que 128 passos de 1/128 s (±1%) e é limitado a 0,25 s; `eyePosition.y` desce até `eyeCrouch` em `crouchTime`.
- [ ] **Passo 2:** rodar → FALHOU.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar → `ok`.
- [ ] **Passo 5:** commit `Teclado e jogador com passo fixo`.

### Tarefa 4: Integração no jogo + exercício Counter-strafe

**Files:** Create `js/modes/movement/base.js`, `js/modes/movement/counterstrafe.js`, `js/movement/fullscreen.js`; Modify `js/main.js`, `js/modes/base.js`, `index.html`, `css/style.css`

**Interfaces:**
- Consumes: `Player`, `inputFromKeys`, `profileFor`, `box`.
- Produces: em `base.js`, propriedades opcionais do `Mode`: `usesMovement = false`, `boxes: Box[] = []`, `spawn = {x:0, z:0, yaw:0}`. O `ctx` ganha `ctx.player` (ou `null`) e `ctx.flash(texto, tipo:'ok'|'bad')`.
- `MovementMode extends Mode` em `js/modes/movement/base.js`: desenha `boxes` como caixas cinzas, cria/descarta seus objetos, e `shoot` padrão que registra `shotInfo()` e devolve `false` com mensagem "Atirou andando (N u/s)" quando não está preciso.
- `enterFullscreenWithKeyLock() -> Promise<{ fullscreen:boolean, keyLock:boolean }>` (`requestFullscreen` + `navigator.keyboard?.lock()`), `exitFullscreen()`.

**Comportamento no `main.js`:** se `mode.usesMovement`, criar `Player(profileFor(settings.game), mode.boxes, mode.spawn)`, ligar `keydown/keyup/wheel` (com `preventDefault` em Ctrl+A/S/D e Espaço), `releaseAll` em `blur` e ao perder o pointer lock, e a cada quadro `player.update` + `camera.position` = olhos. Senão, câmera volta para a origem (modos de mira). HUD ganha `#hud-speed` (velocidade atual e se está preciso) só nos modos de movimento.

**Menu:** o fieldset "Modo" vira duas abas (`Mira` / `Movimentação`), cada uma com seus rádios `name=mode`; Movimentação começa com "Aquecimento de movimento" (`value=moveroutine`) e "Counter-strafe". Campo "Tecla de agachar: Ctrl / C" (salvo em `settings.crouchKey`). Se a trava de teclado falhar, mostrar `#key-warning`: "O navegador não deixou travar o teclado. Ctrl+W pode fechar a aba: use C para agachar."

**Counter-strafe (`key: 'counterstrafe'`):** corredor 16 m × 4 m. Jogador corre em A/D. Quando `horizontalSpeed ≥ 0,9 × run` por 0,3 s, um alvo (esfera como no Reação) aparece à frente a 10 m, desviado até 6°. Tiro: se não preciso → "Atirou andando"; se preciso e acertou → conta. Alvo some em 1,5 s. `metrics()`: `{ shots, accurateShots, hits, accuratePct, avgStopToShotMs, avgShotSpeed }` onde `avgStopToShotMs` = do momento em que a velocidade caiu abaixo de `accurateSpeed` até o tiro.

- [ ] **Passo 1: teste no navegador que falha** (`tests/movement.browser.mjs`, Playwright, `serve.py` em segundo plano, gancho `__aim`): `__aim` ganha `pressKey(code)`, `releaseKey(code)`, `get player`. Roteiro: escolher Counter-strafe, `startSession`, segurar `KeyD` 1 s → `player.body` andou > 3 m; soltar e segurar `KeyA` 0,1 s, soltar → `__aim.player.shotInfo().accurate === true`; `endStep` → `done[0].metrics.shots` existe. Modo Flicks depois disso → `camera.position` = (0,0,0).
- [ ] **Passo 2:** rodar `node tests/movement.browser.mjs` → FALHOU.
- [ ] **Passo 3:** implementar integração, menu, fullscreen e o modo.
- [ ] **Passo 4:** rodar o teste do navegador e os testes Node antigos (`sensitivity`, `stats`, `crosshair`, `movement`) → tudo `ok`.
- [ ] **Passo 5:** teste do Review Focus: com `navigator.keyboard` removido no Playwright, `#key-warning` aparece e `KeyC` agacha quando `crouchKey = 'KeyC'`.
- [ ] **Passo 6:** commit `Movimentação no jogo e exercício de counter-strafe`.

### Tarefa 5: Inimigos que atiram de volta

**Files:** Create `js/movement/enemy.js`; Modify `tests/movement.test.mjs`

**Interfaces — Produces:**
- `createEnemy({ pos:{x,y,z}, aimAt:{x,y,z}, reactionMs=250, swingDegPerS=360 }) -> Enemy` (`aimAt` = pré-mira; `pos.y` = olhos do inimigo).
- `updateEnemy(enemy, dt, playerBody, profile, boxes) -> 'idle'|'reacting'|'swinging'|'fired'`: visível = `lineOfSight(olhos do inimigo, algum de 3 pontos do jogador — cabeça, peito, pés)`. Ao ficar visível começa a reação; depois gira a mira em direção à cabeça atual do jogador a `swingDegPerS`; quando o ângulo até a cabeça (ou peito, se agachado) fica < 1,5°, `fired` (acertou você). Se o jogador some antes, volta a `idle` mas mantém a mira onde parou.
- `enemyHitBoxes(enemy) -> { head: Box, body: Box }` para o tiro do jogador (raycast do Three nos meshes equivalentes).
- `playerSawEnemy(playerEye, enemy, boxes) -> boolean`.

- [ ] **Passo 1: testes que falham:** jogador escondido → `idle` para sempre; jogador aparece exatamente na pré-mira → `fired` entre 250 e 270 ms; aparece 30° fora da pré-mira → `fired` depois de ≥ 250 + 30/360·1000 ms; agachado na linha da pré-mira (que está na altura em pé) leva mais tempo que em pé; some aos 200 ms → nunca `fired`.
- [ ] **Passo 2:** rodar → FALHOU.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar → `ok`.
- [ ] **Passo 5:** commit `Inimigos com reação e giro de mira`.

### Tarefa 6: Salas e exercícios de peek

**Files:** Create `js/movement/rooms.js`, `js/modes/movement/peek.js`, `js/modes/movement/widepeek.js`, `js/modes/movement/jiggle.js`, `js/modes/movement/crouchpeek.js`; Modify `js/main.js` (registrar), `index.html` (rádios), `tests/movement.test.mjs`

**Interfaces:**
- Consumes: `MovementMode`, `createEnemy`, `updateEnemy`, `playerSawEnemy`, `box`.
- Produces: `ROOMS.corner(variant) -> { boxes, spawn, enemySpots:[{pos, aimAt}] }` — parede com uma quina; o jogador nasce atrás dela; inimigos do outro lado em posições sorteadas. `variant` = `'short'|'wide'|'jiggle'|'crouch'` muda distância e pré-mira:
  - short/peek: inimigo a 6–12 m, pré-mira na quina.
  - wide: inimigo a 3–5 m, pré-mira colada na quina (sair largo = longe da pré-mira).
  - jiggle: inimigo a 15–25 m, `reactionMs 250`, `swingDegPerS 720` (estilo AWP).
  - crouch: pré-mira na altura da cabeça em pé, inimigo a 8–12 m.
- Teste de sala: `spawn` não tem linha de visão com nenhum `enemySpot` em nenhuma variante (jogador nasce escondido).

**Regras comuns:** uma "rodada" = um inimigo. Rodada termina com abate (tiro preciso na hitbox), `fired` (você morreu) ou 4 s. Depois, 0,8 s e novo inimigo; jogador volta ao spawn se morreu.
- Peek e atire (`peek`) e Wide peek (`widepeek`): métrica `cleanKills` (abates sem `fired` na rodada); `metrics()` `{ rounds, cleanKills, deaths, movingShots, avgTimeToKillMs }`.
- Crouch peek (`crouchpeek`): abate só conta se você estava agachado no tiro; mesma métrica.
- Jiggle (`jiggle`): não precisa atirar. Um peek = sair da cobertura e voltar. Seguro = `playerSawEnemy` foi verdadeiro e o inimigo não chegou a `fired`. Métrica `{ peeks, safePeeks, safePct, avgExposedMs }`. Sair sem ver o inimigo não conta como peek.

- [ ] **Passo 1:** teste de sala (Node) e, no teste do navegador, iniciar cada um dos 4 modos, esperar 1 s, `endStep` sem erro e métricas com as chaves acima.
- [ ] **Passo 2:** rodar → FALHOU.
- [ ] **Passo 3:** implementar sala e os 4 modos.
- [ ] **Passo 4:** rodar → `ok`.
- [ ] **Passo 5:** commit `Exercícios de peek: peek e atire, wide, jiggle e crouch`.

### Tarefa 7: Bunny hop

**Files:** Create `js/modes/movement/bhop.js`; Modify `js/movement/rooms.js`, `js/main.js`, `index.html`

**Interfaces — Produces:** `ROOMS.bhopCourse() -> { boxes, spawn, finish: Box }` — pista de ~60 m com caixas baixas para pular por cima e uma faixa de chegada. Modo `bhop`: cronômetro começa ao sair do spawn, para ao entrar em `finish`, volta ao spawn. `metrics()` `{ runs, bestRunS, avgRunS, topSpeed }`. HUD mostra velocidade e "W segurado no ar" (só CS2) quando W está apertado sem o chão.

- [ ] **Passo 1:** teste no navegador: iniciar `bhop`, teleportar o jogador para dentro de `finish` via `__aim.player.body.pos` → `runs === 1`.
- [ ] **Passo 2:** rodar → FALHOU.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar → `ok`.
- [ ] **Passo 5:** commit `Exercício de bunny hop`.

### Tarefa 8: Aquecimento de movimento, Progresso por jogo e pior técnica do dia

**Files:** Modify `js/stats.js`, `js/progress.js`, `js/main.js`, `index.html`, `tests/stats.test.mjs`

**Interfaces — Produces:**
- `MODE_METRICS` ganha 6 entradas com `perGame: true`:
  - `counterstrafe`: "Tiros parados", %, maior melhor, `accuratePct × 100`.
  - `peek`, `widepeek`, `crouchpeek`: "Abates limpos por minuto", /min, maior melhor, `cleanKills / (seconds/60)`.
  - `jiggle`: "Peeks seguros", %, maior melhor, `safePct × 100`.
  - `bhop`: "Melhor percurso", s, menor melhor, `bestRunS`.
- `stepsForMode(history, key, game = null)`: se `MODE_METRICS[key].perGame` e `game` dado, só sessões com `session.game === game`.
- `compareStep(previousHistory, step, game = null)` repassa `game`.
- `worstTechnique(comparisons: Array<{ key, vsAvg }|null>) -> key|null`: menor `vsAvg` negativo entre chaves `perGame`; `null` se nenhum está abaixo da média.
- `MOVE_ROUTINE = ['counterstrafe', 'peek', 'jiggle', 'widepeek', 'crouchpeek', 'bhop']` no `main.js`; `buildQueue('moveroutine')` usa 75 s por etapa.
- Resultado do aquecimento de movimento: linha de destaque "Pior técnica hoje: <nome> (−N% vs. sua média)".
- Progresso: o seletor ganha um grupo "Movimentação" com os 6; para eles, filtra pelo jogo escolhido no menu e mostra "(CS2)" ou "(Valorant)" no título.

- [ ] **Passo 1: testes que falham** em `tests/stats.test.mjs`: sessão CS2 de `peek` não entra na média de uma comparação feita com `game='valorant'` (vira `first: true`); `flick` continua misturando jogos; `worstTechnique` escolhe o mais negativo, ignora `null` e modos de mira, e devolve `null` se tudo ≥ 0; histórico antigo sem `game` não quebra `stepsForMode(…, 'peek', 'cs2')` (fica fora).
- [ ] **Passo 2:** `node tests/stats.test.mjs` → FALHOU.
- [ ] **Passo 3:** implementar stats, rotina, tela de resultado e Progresso.
- [ ] **Passo 4:** rodar todos os testes Node e o do navegador → `ok`.
- [ ] **Passo 5:** commit `Aquecimento de movimento e Progresso separado por jogo`.

### Tarefa 9: Painel de ajuste, README e calibração com Felipe

**Files:** Create `js/movement/tuning.js`; Modify `js/main.js`, `README.md`

**Interfaces — Produces:** `openTuningPanel(profile, onChange)` — só com `?ajuste` na URL: um painel lateral com um campo numérico por valor do perfil (mostrado em u/s no CS2), botão "Copiar valores" (JSON para a área de transferência) e "Voltar ao padrão". Mudanças valem na hora.

- [ ] **Passo 1:** implementar o painel; checar no navegador que mudar `friction` muda o tempo de parada mostrado no HUD.
- [ ] **Passo 2:** README: seção "Movimentação" (exercícios, teclas, aviso do Ctrl+W/tela cheia, como abrir o painel de ajuste) e `node tests/movement.test.mjs` na lista de testes.
- [ ] **Passo 3:** commit `Painel de ajuste do movimento e README`, push no branch `modo-movimentacao`, abrir PR.
- [ ] **Passo 4 (Felipe):** jogar cada exercício no CS2 e no Valorant com `?ajuste`, comparar parada, pulo e agachar com os jogos e mandar os valores copiados. Os valores dele entram nos perfis (e os testes da Tarefa 1 são atualizados para eles) antes do merge.
