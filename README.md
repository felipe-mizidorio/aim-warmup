# Aim Warm-up

Jogo 3D no navegador para aquecer a mira antes de jogar Counter-Strike 2, Valorant ou Rainbow Six Siege.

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

| Jogo              | Graus por contagem do mouse | FOV vertical                         |
| ----------------- | --------------------------- | ------------------------------------ |
| CS2               | 0,022 × sensibilidade       | 73,74° (90° horizontal em 4:3)       |
| Valorant          | 0,07 × sensibilidade        | 70,53° (103° horizontal em 16:9)     |
| Rainbow Six Siege | 0,00573 × sensibilidade     | o que você usa no jogo, de 60° a 90° |

No Rainbow Six Siege:

- Use a sensibilidade **horizontal** do mouse. Ela vale para o tiro sem mirar com a arma (hipfire); a sensibilidade e o zoom de cada mira (ADS) não são simulados.
- O FOV é uma opção do jogador, então o menu mostra um campo para digitar o seu. O número do Siege já é o FOV vertical. O campo começa em 90, o valor mais comum entre profissionais; o padrão do Siege é 60.
- A conta usa o `MouseSensitivityMultiplierUnit` padrão (0,02) do `GameSettings.ini`. Se você mudou esse valor, digite sensibilidade × seu valor ÷ 0,02.

O DPI do mouse não muda a conta (é o mesmo mouse no jogo e aqui); ele só é usado para mostrar os cm/360°.

O jogo pede ao navegador o movimento "cru" do mouse (`unadjustedMovement`). Se o navegador não suportar, deixe a sensibilidade do Windows em 6/11 e desligue "Aumentar precisão do ponteiro".

## Modos

Cada modo sozinho dura 60 s.

- [x] **Flicks:** 3 alvos na parede; acerte o mais rápido possível.
- [x] **Tracking:** alvo que muda de direção como um inimigo fazendo strafe; conta o tempo com a mira em cima (não precisa clicar).
- [x] **Headshot:** bonecos aparecem perto da mira com a cabeça na altura dos olhos; só tiro na cabeça elimina.
- [x] **Reação:** espere o alvo aparecer perto da mira e atire; atirar antes conta como "cedo demais".
- [x] **Aquecimento completo:** os 4 modos em sequência, 75 s cada (~5 min), com contagem de 3 s entre eles.

## Dificuldade

No menu, escolha o nível antes de começar. Vale para o modo sozinho e para o aquecimento completo. Subir o nível sempre diminui o tamanho dos alvos e, conforme o modo, mexe em outras coisas:

| Nível       | Flicks                                                                                | Tracking                           | Headshot                                                      | Reação                                                   |
| ----------- | ------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| **Fácil**   | Alvos maiores e mais juntos                                                           | Alvo maior e mais lento            | Cabeça maior, boneco mais perto da mira                       | Alvo maior, mais perto, fica 2 s                         |
| **Médio**   | O jogo de antes dos níveis                                                            | Igual                              | Igual                                                         | Igual                                                    |
| **Difícil** | Menores e mais espalhados, andam devagar, somem em 2,5 s, 1 alvo azul                 | Mais rápido e muda mais de direção | Cabeça menor, boneco anda de lado e some em 1,8 s             | Menor, mais longe, fica 1,1 s; 25% de chance de ser azul |
| **Insano**  | Mínimos e bem espalhados, rápidos e mudando de direção, somem em 1,6 s, 2 alvos azuis | Ainda mais rápido e imprevisível   | Cabeça mínima, boneco rápido e mudando de lado, some em 1,2 s | Mínimo, longe, fica 0,8 s; 35% de chance de ser azul     |

- **Alvos azuis:** não atire neles. Acertar um tira 100 pontos. No Reação, o certo é deixar o azul passar.
- **Penalidade por erro:** no Difícil cada tiro errado tira 25 pontos, no Insano 50 (no Headshot, tiro no corpo também conta como erro). Os pontos nunca ficam abaixo de zero.
- No Flicks, o alvo fica transparente pouco antes de sumir.

O nível escolhido fica salvo. O progresso é separado por nível (veja abaixo).

## Mira

No menu, abra **Mira** e cole o código de compartilhamento da sua mira:

- **CS2:** Configurações > Mira > Compartilhar ou importar > Copiar (código que começa com `CS`). Os códigos `CSGO-...` gerados pelo CS2 em setembro de 2026 também funcionam; os do CS:GO antigo não (o próprio CS2 não aceita mais).
- **Valorant:** Configurações > Mira > Exportar perfil (código que começa com `0;`). Só a mira principal é usada.

O Rainbow Six Siege não tem código de mira para copiar. Jogando com ele, use a mira padrão ou cole um código do CS2 ou do Valorant.

O tamanho segue cada jogo:

- O CS2 guarda no código a altura de tela em que a mira foi feita e a reescala para manter a proporção da tela. O jogo faz o mesmo com a altura da janela, então não precisa informar resolução. (Resolução esticada 4:3 ainda não é considerada.)
- O Valorant desenha a mira em pixels fixos, então ela fica menor em telas maiores. Por isso, com código do Valorant, escolha a resolução que você usa lá.

A escala usa a altura da janela, a mesma referência do FOV vertical, então a mira fica na mesma proporção dos alvos que no jogo. A mira aparece sempre "parada": o jogo não tem recuo, então não há abertura ao andar ou atirar. Os estilos círculo e quadrado do CS2 são aproximados.

## Som

Todos os sons são gerados na hora pelo navegador (Web Audio API), sem arquivos de áudio:

- **Tiro** a cada clique (no Tracking o clique não faz som, porque não conta).
- **Acerto:** um "tick" agudo. A cada acerto seguido o tom sobe por uma escala musical (combo); no topo, as notas mais altas se alternam para não ficar repetitivo, e a cada 10 acertos seguidos toca um acorde. Um erro zera o combo.
- **Headshot:** um "dong" de sino, mais grave e mais longo que o acerto comum. Tiro no corpo faz um baque abafado.
- **Erro:** som grave e discreto. Atirar cedo demais no modo Reação faz um zumbido.
- **Contagem regressiva:** bipes nos últimos 3 segundos de cada etapa e entre as etapas do aquecimento, e um bipe agudo no começo.
- **Fim da partida:** arpejo curto.

No menu, em **Som**, dá para mudar o volume, tirar o som e ligar ou desligar separadamente o som do tiro e os de acerto e erro. A tecla <kbd>M</kbd> liga e desliga o som a qualquer momento, inclusive jogando.

## Progresso

Cada sessão terminada fica salva no próprio navegador (`localStorage`); nada é enviado para fora. No fim de cada modo o jogo mostra se você bateu seu recorde ou como foi em relação à média das últimas 5 vezes. A tela **Ver progresso** tem, por modo, um gráfico da evolução, o melhor resultado, a média recente e as últimas 10 sessões.

Recordes, médias e gráficos são separados por nível de dificuldade: escolha o nível na tela de Progresso (ela abre no nível do menu). As sessões jogadas antes dos níveis existirem contam como **Médio**, que é o mesmo jogo de antes.

As métricas não dependem da duração (60 s sozinho, 75 s no aquecimento), para dar para comparar:

| Modo     | Métrica                                |
| -------- | -------------------------------------- |
| Flicks   | Alvos por minuto                       |
| Tracking | % do tempo com a mira no alvo          |
| Headshot | Headshots por minuto                   |
| Reação   | Tempo de reação médio (menor é melhor) |

O histórico é de cada navegador: Chrome e Edge, ou dois computadores, têm históricos separados.

## Desenvolvimento

O jogo não precisa de instalação nem de build. As ferramentas de qualidade usam o Node.js 22 ou mais novo:

```bash
npm install
npm run check       # lint, formatação e testes unitários
npm run test:e2e    # testes no navegador (antes, uma vez: npx playwright install chromium)
```

O fluxo de branches, o padrão de commits e as verificações das PRs estão em [CONTRIBUTING.md](CONTRIBUTING.md).

## Estrutura

- `index.html`, `css/style.css`: interface
- `js/main.js`: cena 3D, mouse, fluxo do jogo
- `js/sensitivity.js`: conversão de sensibilidade
- `js/difficulty.js`: níveis de dificuldade e os parâmetros de cada modo em cada nível
- `js/stats.js`: histórico salvo no navegador, recordes e médias
- `js/storage.js`: nomes das chaves salvas no navegador (a versão de teste usa as suas)
- `js/progress.js`: tela de Progresso e gráfico
- `js/audio.js`: sons sintetizados e controle de volume
- `js/crosshair/`: leitura dos códigos de mira (`valorant.js`, `cs2.js`), cálculo em pixels (`index.js`) e desenho (`draw.js`)
- `js/modes/`: um arquivo por modo de treino (`base.js` tem a interface comum)
- `vendor/`: Three.js r170 (licença MIT em `vendor/THREE-LICENSE`) e csgo-sharecode 7.0.1 (licença MIT em `vendor/csgo-sharecode/LICENSE`)
- `tests/`: testes unitários e, em `tests/e2e/`, testes no navegador
- `.github/`: verificações que rodam em cada PR
