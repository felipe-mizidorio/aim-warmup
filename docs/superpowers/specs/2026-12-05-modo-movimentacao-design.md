# Treino de movimentação (design)

Rascunho de 2026-12-05, aguardando aprovação de Felipe.

## Por quê
Felipe quer aquecer também a movimentação antes de jogar CS2 ou Valorant. O
problema muda de um dia para o outro: em alguns dias ele atira ainda andando
(counter-strafe falho), em outros ele entra mal nos ângulos (peeks). O treino
precisa cobrir os dois e mostrar qual técnica está pior naquele dia.

As técnicas são as mesmas nos dois jogos: counter-strafing, strafe/peek, short
peek / jiggle peek, wide peek e crouch peek. A diferença é o bunny hop: no CS2
é preciso soltar o W no ar; no Valorant, não.

## Objetivos
- Uma seção **Movimentação** separada dos modos de mira, com modos próprios.
  O jogo fica modular: o movimento é um módulo à parte e cada exercício é um
  modo que o usa. Os modos de mira não mudam (câmera parada).
- Movimento em primeira pessoa que **imita o jogo escolhido** (CS2 ou Valorant):
  velocidade, aceleração, freio, andar (Shift), agachar (Ctrl), pulo.
- Exercícios curtos, um por técnica (abordagem A), cada um com uma métrica
  principal que entra no Progresso.
- Um **aquecimento de movimento** que encadeia os exercícios, como o de mira.
- Base pronta para um **mapa livre** depois (abordagem B, fase 2).

## Fora do escopo (agora)
- O mapa livre estilo partida (fase 2; ver "Abordagens").
- Recuo, spray, troca de arma, granadas, habilidades do Valorant.
- Inimigos que andam pelo mapa. Nesta fase eles ficam parados segurando ângulos.
- Escadas, rampas, surf. Só chão plano, caixas e paredes.
- Teclas totalmente configuráveis (só a tecla de agachar é configurável).

## Anti-objetivos (falharia mesmo funcionando)
- **Sensação diferente do jogo.** Se o freio ou a regra de precisão não
  baterem com o CS2/Valorant, o treino ensina o hábito errado. Isso é o
  ponto mais importante do design.
- Recriar mapas reais (Dust2, Ascent etc.). As salas são genéricas.
- Fechar a aba sem querer no meio do treino (Ctrl+W, ver "Teclado").

## Abordagens
1. **Exercícios curtos, um por técnica (escolhida por Felipe para começar).**
   Segue o padrão atual (modos de 60 s + rotina) e mede cada técnica à parte,
   então o Progresso mostra qual está ruim no dia.
2. Mapa livre estilo partida, avaliando tudo junto. Mais realista, mas não
   mostra qual técnica falhou e dá muito mais trabalho.
3. **Começar pela 1 e adicionar a 2 depois (decisão de Felipe).** O mapa livre
   reaproveita o mesmo módulo de movimento e as mesmas salas em forma de dados.

## Decisões

### Módulo de movimento (`js/movement/`)
- Jogador como uma caixa (largura ~ ombros, altura em pé/agachado) com
  colisão contra caixas alinhadas aos eixos. As salas são listas de caixas
  (dados), para o mapa livre ser só mais uma sala.
- Física em passo fixo (ex.: 128 Hz, como o tick do CS2), independente do FPS.
- Um **perfil por jogo** em `js/movement/profiles.js`. O jogo escolhido no menu
  (o mesmo da sensibilidade) escolhe o perfil.
- **CS2**: modelo do motor Source (aceleração no chão, atrito com
  "stopspeed", aceleração no ar limitada). Valores de partida, a conferir com
  o CS2 atual: `sv_accelerate 5.5`, `sv_friction 5.2`, `sv_stopspeed 80`,
  `sv_airaccelerate 12`, `sv_gravity 800`, pulo ~54 unidades de altura.
  Arma de referência: rifle (AK-47, 215 u/s correndo). Andar ≈ 52% e agachar
  ≈ 34% da velocidade. 1 unidade = 2,54 cm.
- **Valorant**: freio bem mais rápido. Meta medida pela Riot (Phantom, saindo de
  corrida): 61% da velocidade em 0,055 s, 25% em 0,104 s, parado em 0,160 s
  com counter-strafe; 0,065 / 0,110 / 0,170 s só soltando a tecla. Os
  parâmetros do perfil são ajustados até bater esses tempos.
- **Conferência da sensação.** O modelo Source com esses valores é o ponto de
  partida para o CS2. Como o implementador não roda os jogos, quem confere é
  Felipe: o plano inclui uma etapa em que ele joga e compara com o CS2/Valorant.
  Para isso, um painel de ajuste escondido (abre com `?ajuste` na URL) deixa
  mudar os valores do perfil ao vivo e copiar o resultado. Os testes de
  unidade garantem os tempos-meta; o painel resolve o que só se sente jogando.
- **Bunny hop**: no CS2, a aceleração no ar do modelo Source faz o W segurado
  atrapalhar o ganho de velocidade naturalmente (não é uma regra "fake"), com
  perda de velocidade ao aterrissar (stamina). No Valorant, segurar W no ar não
  atrapalha. Pulo também na rodinha do mouse (muita gente usa assim).

### Regra de precisão do tiro
- Cada perfil define a velocidade máxima em que o tiro é preciso.
  CS2: abaixo de ~34% da velocidade máxima da arma. Valorant: zona morta de 25%.
- Tiro acima do limite **não acerta** e mostra "atirou andando" com a velocidade
  daquele momento. É binário de propósito: o retorno fica claro para treinar.
  (Minha decisão; spread realista pode vir depois.)
- Toda vez que atira, o HUD mostra a velocidade no tiro e se estava preciso.

### Teclado
- WASD andar, Shift andar devagar, Ctrl agachar, Espaço e rodinha pular.
- **Ctrl+W fecha a aba** e o navegador não deixa a página impedir isso fora da
  tela cheia. Ao começar um modo de movimento, o jogo entra em tela cheia e
  pede a trava de teclado (Keyboard Lock API, Chrome/Edge). Se não der, o menu
  avisa e sugere usar C para agachar (opção no menu).

### Exercícios (cada um 60 s sozinho, 75 s na rotina)
Os inimigos são bonecos parados que **atiram de volta**, com um modelo simples
de mira (minha decisão):
- Cada inimigo tem uma **mira parada** num ponto do ângulo (pré-mira), na altura
  da cabeça de alguém em pé.
- **Visível** = existe linha de visão livre entre os olhos do inimigo e a caixa
  do jogador (e vice-versa). É a mesma regra para "você viu o inimigo".
- Quando você fica visível, o inimigo espera o **tempo de reação** (~250 ms) e
  depois **gira a mira** até você numa velocidade fixa. Quanto mais longe da
  pré-mira você aparece, mais ele demora. Quando a mira chega em você, ele
  acerta (se você sumir antes, ele não atira).
- Isso faz o wide peek valer a pena (aparecer longe da pré-mira) e o crouch peek
  também (a pré-mira está na altura em pé; ele precisa ajustar para baixo).

1. **Counter-strafe** — corredor livre. Você corre de um lado para o outro
   (A/D). Um alvo aparece à frente em momento aleatório, só quando você está
   em velocidade alta. Pare e atire. Métrica principal: **% de tiros precisos**
   (parado ao atirar). Também: tempo da troca de tecla até o tiro e velocidade
   média no tiro.
2. **Peek e atire (strafe/short peek)** — atrás de uma parede, inimigo em
   posição aleatória do outro lado. Saia, pare, mate, volte. Métrica: **abates
   sem levar tiro por minuto**.
3. **Jiggle peek** — um inimigo segura o ângulo (estilo AWP, mira mais rápida).
   O objetivo é ver onde ele está e voltar antes do tiro dele, várias vezes.
   Um peek só conta se você teve linha de visão com ele; sair 1 cm sem vê-lo
   não conta. Métrica: **% de
   peeks seguros**; também tempo médio exposto.
4. **Wide peek** — o inimigo segura um ângulo colado na parede. Saia largo, em
   velocidade, pare e mate antes dele reagir. Métrica: **abates sem levar tiro
   por minuto**.
5. **Crouch peek** — o inimigo mira na altura da cabeça em pé. Saia agachado;
   o primeiro tiro dele erra se você estiver agachado. Métrica: **abates sem
   levar tiro por minuto**.
6. **Bunny hop** — percurso com caixas e chegada; regra do jogo escolhido.
   Métrica: **tempo do percurso** (menor é melhor); também velocidade máxima.

- **Aquecimento de movimento**: os 6 em sequência (~7,5 min com 75 s cada).
  Minha decisão; se ficar longo, dá para tirar o bunny hop da rotina.
- Tempo de reação dos inimigos: fixo num valor "jogador médio" (~250 ms) nesta
  fase. Minha decisão.

### Menu e Progresso
- No menu, o campo "Modo" ganha duas abas: **Mira** (como hoje) e
  **Movimentação** (os 6 exercícios + aquecimento de movimento).
- Cada exercício entra no `MODE_METRICS` com sua métrica principal e no seletor
  do Progresso, com recorde e comparação com a média recente, como os modos de
  mira. Histórico continua no mesmo `localStorage`.
- **Progresso separado por jogo** nos modos de movimento: a física é diferente
  no CS2 e no Valorant, então recordes e médias só comparam sessões do mesmo
  jogo (a sessão salva já guarda `game`). Os modos de mira continuam juntos,
  como hoje. (Minha decisão.)
- **Pior técnica do dia**: no fim do aquecimento de movimento, a tela de
  resultado destaca o exercício que ficou mais abaixo da sua própria média
  recente (em %, para comparar unidades diferentes). É o motivo do treino:
  ver qual técnica está pior naquele dia. (Minha decisão.)
- Mira personalizada (código do CS2/Valorant) também aparece nos modos de
  movimento.

### Testes
- Testes de unidade da física (como os `tests/*.test.mjs` atuais): tempo de
  parada de cada perfil bate com as metas acima; no CS2, pular segurando W
  ganha menos velocidade do que sem W; no Valorant, não faz diferença.
- Teste no navegador (Playwright com o gancho `__aim`) para cada exercício
  começar, rodar e salvar o resultado.

## Fica para o implementador
- Valores finais dos perfis (conferir com o CS2 atual e ajustar o Valorant até
  os tempos da Riot baterem). Altura dos olhos em pé/agachado em cada jogo.
- Forma exata das salas de cada exercício e dos bonecos.
- Como o `main.js` liga o movimento só nos modos que usam (ex.: flag no modo).
- Arquivos e nomes dentro de `js/movement/` e `js/modes/`.
