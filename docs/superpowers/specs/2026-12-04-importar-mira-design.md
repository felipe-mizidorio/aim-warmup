# Importar mira do Valorant e do CS2 (design curto)

Aprovado por Felipe em 2026-12-04.

## Por quê
Aquecer com a mesma mira que se usa no jogo. O usuário cola o código de
compartilhamento da mira e o jogo desenha a mesma mira, no mesmo tamanho
relativo à tela.

## Objetivos
- Aceitar código do CS2 (`CS` + 44 caracteres, formato `cs2-v1`, e os
  formatos da era CS2 `legacy-v3`/`legacy-v4` no contêiner `CSGO-xxxxx-...`).
- Aceitar código do Valorant (`0;P;...`), só o perfil principal.
- Reconhecer o jogo pelo formato do código.
- Prévia ao vivo no menu, botão para voltar à mira padrão, salvar no navegador.

## Fora do escopo
- Abertura dinâmica da mira (andar/atirar): o jogo não tem recuo; mostra a mira parada.
- Resolução esticada do CS2 (4:3 stretched): fica para depois.
- Mira de ADS/sniper do Valorant e ponto da luneta do CS2.
- Códigos `legacy-v1` (CS:GO): o CS2 não aceita mais; mostrar aviso.

## Abordagens
1. **Colar código + desenhar num canvas 2D por cima do jogo (escolhida).**
   Fiel em pixels, nítido, independente do Three.js.
2. Editor manual com controles deslizantes: mais trabalho e não é o pedido.
3. Desenhar a mira dentro da cena 3D: borra e complica o arredondamento de pixel.

## Decisões
- CS2: decodificação com `csgo-sharecode` (MIT, ESM, sem dependências), copiado
  em `vendor/csgo-sharecode/`. Tamanhos em pixels na altura `screenHeight` do
  código; escala = altura da janela (px do dispositivo) / screenHeight.
- Valorant: leitor próprio em `js/crosshair/valorant.js`. Pixels fixos; escala =
  altura da janela / altura da resolução do usuário no Valorant (campo, padrão 1080).
- A escala usa a altura da janela, a mesma referência do FOV vertical, então a
  mira fica na mesma proporção dos alvos que no jogo.
- Valores escalados são arredondados para pixels inteiros do dispositivo.
- Modelo comum de desenho (`js/crosshair/render.js`): lista de retângulos
  (linhas, ponto) com cor/opacidade e contorno; estilos de círculo/quadrado/quad
  do CS2 desenhados de forma aproximada.
- Geometria CS2 (pixel): gap = distância do centro até a ponta interna de cada
  barra; contorno de 1 px; ponto = quadrado com a espessura; T remove a barra de cima.
- Geometria Valorant: offset = distância do centro até a ponta interna; contorno
  com espessura `t` e opacidade `o`; ponto com tamanho `z` e opacidade `a`.

## Fica para o implementador
- Aparência exata dos estilos circulo/quad do CS2 (aproximação aceitável).
