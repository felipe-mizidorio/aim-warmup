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

## Progresso

Cada sessão terminada fica salva no próprio navegador (`localStorage`); nada é enviado para fora. No fim de cada modo o jogo mostra se você bateu seu recorde ou como foi em relação à média das últimas 5 vezes. A tela **Ver progresso** tem, por modo, um gráfico da evolução, o melhor resultado, a média recente e as últimas 10 sessões.

As métricas não dependem da duração (60 s sozinho, 75 s no aquecimento), para dar para comparar:

| Modo | Métrica |
|------|---------|
| Flicks | Alvos por minuto |
| Tracking | % do tempo com a mira no alvo |
| Headshot | Headshots por minuto |
| Reação | Tempo de reação médio (menor é melhor) |

O histórico é de cada navegador: Chrome e Edge, ou dois computadores, têm históricos separados.

## Testes

```bash
node tests/sensitivity.test.mjs
node tests/stats.test.mjs
```

## Estrutura

- `index.html`, `css/style.css`: interface
- `js/main.js`: cena 3D, mouse, fluxo do jogo
- `js/sensitivity.js`: conversão de sensibilidade
- `js/stats.js`: histórico salvo no navegador, recordes e médias
- `js/progress.js`: tela de Progresso e gráfico
- `js/modes/`: um arquivo por modo de treino (`base.js` tem a interface comum)
- `vendor/`: Three.js r170 (licença MIT em `vendor/THREE-LICENSE`)
