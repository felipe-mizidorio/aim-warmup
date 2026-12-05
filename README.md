# Aim Warm-up

Jogo 3D no navegador para aquecer a mira antes de jogar Counter-Strike 2 ou Valorant.

**Jogar agora:** https://felipe-mizidorio.github.io/aim-warmup/ (Chrome ou Edge recomendados)

## Como rodar localmente

Precisa só do Python. Na pasta do projeto:

```bash
py serve.py          # Windows (ou: python serve.py)
python3 serve.py     # Linux / Mac
```

O navegador abre sozinho em http://localhost:8000.

Use o `serve.py` em vez de `python -m http.server`: no Windows, o servidor padrão do Python muitas vezes envia os arquivos `.js` como "text/plain" (tipo lido do Registro do Windows), e o Chrome se recusa a rodar o jogo.

Abrir o `index.html` com dois cliques **não funciona**: a página aparece, mas os botões não respondem. A própria página mostra um aviso nesse caso.

## Sensibilidade

Escolha o jogo e digite a mesma sensibilidade que você usa nele. O giro da câmera é igual ao do jogo:

| Jogo | Graus por contagem do mouse | FOV vertical |
|------|-----------------------------|--------------|
| CS2 | 0,022 × sensibilidade | 73,74° (90° horizontal em 4:3) |
| Valorant | 0,07 × sensibilidade | 70,53° (103° horizontal em 16:9) |

O DPI do mouse não muda a conta (é o mesmo mouse no jogo e aqui); ele só é usado para mostrar os cm/360°.

O jogo pede ao navegador o movimento "cru" do mouse (`unadjustedMovement`). Se o navegador não suportar, deixe a sensibilidade do Windows em 6/11 e desligue "Aumentar precisão do ponteiro".

## Modos

Cada modo sozinho dura 60 s.

- [x] **Flicks:** 3 alvos na parede; acerte o mais rápido possível.
- [x] **Tracking:** alvo que muda de direção como um inimigo fazendo strafe; conta o tempo com a mira em cima (não precisa clicar).
- [x] **Headshot:** bonecos aparecem perto da mira com a cabeça na altura dos olhos; só tiro na cabeça elimina.
- [x] **Reação:** espere o alvo aparecer perto da mira e atire; atirar antes conta como "cedo demais".
- [x] **Aquecimento completo:** os 4 modos em sequência, 75 s cada (~5 min), com contagem de 3 s entre eles.

## Movimentação

No menu, em **Modo**, abra a aba **Movimentação**. O movimento imita o jogo escolhido em Sensibilidade (CS2 ou Valorant): velocidade, freio, pulo e quando o tiro fica preciso.

- **Counter-strafe:** corra de um lado para o outro; com você em velocidade alta, um alvo aparece. Pare e atire. Tiro andando não acerta, e o jogo mostra sua velocidade na hora do tiro.
- **Peek e atire:** saia da quina, pare, mate o inimigo e volte.
- **Jiggle peek:** um inimigo de longe segura a quina. Mostre-se só o bastante para vê-lo e volte antes do tiro.
- **Wide peek:** o inimigo está perto, com a mira colada na quina. Saia largo, pare e mate.
- **Crouch peek:** a mira do inimigo está na altura de quem está em pé. Saia agachado; o abate só vale agachado.
- **Bunny hop:** percurso com pulos, contra o relógio. No CS2, segurar W no ar atrapalha (o jogo avisa); no Valorant, não.
- **Aquecimento de movimento:** os 6 em sequência, 75 s cada (~7,5 min). No fim, o jogo mostra a técnica que ficou mais abaixo da sua média.

Os inimigos reagem em 250 ms e depois giram a mira até você. Quanto mais longe da mira deles você aparece (ou mais abaixo, agachado), mais tempo você tem.

**Teclas:** WASD anda, Shift anda devagar, Ctrl agacha (dá para trocar para C no menu), Espaço ou rodinha do mouse pula.

**Ctrl+W:** no navegador, Ctrl+W fecha a aba. Nos modos de movimento o jogo entra em tela cheia e trava o teclado (Chrome e Edge) para isso não acontecer. Se o navegador não deixar, aparece um aviso: use C para agachar.

**Calibrar a sensação:** abra o jogo com `?ajuste` no fim do endereço (ex.: `http://localhost:8000/?ajuste`). Aparece um painel com os valores do movimento (no CS2, em unidades do jogo). As mudanças valem na hora; "Copiar valores" copia tudo para mandar de volta.

## Mira

No menu, abra **Mira** e cole o código de compartilhamento da sua mira:

- **CS2:** Configurações > Mira > Compartilhar ou importar > Copiar (código que começa com `CS`). Os códigos `CSGO-...` gerados pelo CS2 em setembro de 2026 também funcionam; os do CS:GO antigo não (o próprio CS2 não aceita mais).
- **Valorant:** Configurações > Mira > Exportar perfil (código que começa com `0;`). Só a mira principal é usada.

O tamanho segue cada jogo:

- O CS2 guarda no código a altura de tela em que a mira foi feita e a reescala para manter a proporção da tela. O jogo faz o mesmo com a altura da janela, então não precisa informar resolução. (Resolução esticada 4:3 ainda não é considerada.)
- O Valorant desenha a mira em pixels fixos, então ela fica menor em telas maiores. Por isso, com código do Valorant, escolha a resolução que você usa lá.

A escala usa a altura da janela, a mesma referência do FOV vertical, então a mira fica na mesma proporção dos alvos que no jogo. A mira aparece sempre "parada": o jogo não tem recuo, então não há abertura ao andar ou atirar. Os estilos círculo e quadrado do CS2 são aproximados.

## Progresso

Cada sessão terminada fica salva no próprio navegador (`localStorage`); nada é enviado para fora. No fim de cada modo o jogo mostra se você bateu seu recorde ou como foi em relação à média das últimas 5 vezes. A tela **Ver progresso** tem, por modo, um gráfico da evolução, o melhor resultado, a média recente e as últimas 10 sessões.

As métricas não dependem da duração (60 s sozinho, 75 s no aquecimento), para dar para comparar:

| Modo | Métrica |
|------|---------|
| Flicks | Alvos por minuto |
| Tracking | % do tempo com a mira no alvo |
| Headshot | Headshots por minuto |
| Reação | Tempo de reação médio (menor é melhor) |
| Counter-strafe | % de tiros parados |
| Peek e atire, Wide peek, Crouch peek | Abates limpos (sem levar tiro) por minuto |
| Jiggle peek | % de peeks seguros |
| Bunny hop | Melhor percurso (menor é melhor) |

Os modos de movimento têm recordes e médias separados por jogo, porque a física do CS2 e a do Valorant são diferentes. O Progresso mostra os do jogo escolhido no menu.

O histórico é de cada navegador: Chrome e Edge, ou dois computadores, têm históricos separados.

## Testes

```bash
node tests/sensitivity.test.mjs
node tests/stats.test.mjs
node tests/crosshair.test.mjs
node tests/movement.test.mjs
node tests/movement.browser.mjs   # abre o jogo num Chromium sem janela (precisa do Playwright)
```

## Estrutura

- `index.html`, `css/style.css`: interface
- `js/main.js`: cena 3D, mouse, fluxo do jogo
- `js/sensitivity.js`: conversão de sensibilidade
- `js/stats.js`: histórico salvo no navegador, recordes e médias
- `js/progress.js`: tela de Progresso e gráfico
- `js/crosshair/`: leitura dos códigos de mira (`valorant.js`, `cs2.js`), cálculo em pixels (`index.js`) e desenho (`draw.js`)
- `js/modes/`: um arquivo por modo de treino (`base.js` tem a interface comum); `js/modes/movement/` tem os de movimentação
- `js/movement/`: física (`physics.js`) com um perfil por jogo (`profiles.js`), colisão (`collision.js`), teclado (`input.js`), jogador (`player.js`), inimigos (`enemy.js`), salas (`rooms.js`), tela cheia (`fullscreen.js`) e painel de ajuste (`tuning.js`)
- `vendor/`: Three.js r170 (licença MIT em `vendor/THREE-LICENSE`) e csgo-sharecode 7.0.1 (licença MIT em `vendor/csgo-sharecode/LICENSE`)
