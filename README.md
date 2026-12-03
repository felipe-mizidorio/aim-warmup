# Aim Warm-up

Jogo 3D no navegador para aquecer a mira antes de jogar Counter-Strike 2 ou Valorant.

## Como rodar

Não precisa instalar nada além de um servidor de arquivos estáticos (os módulos JavaScript não carregam via `file://`):

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Sensibilidade

Escolha o jogo e digite a mesma sensibilidade que você usa nele. O giro da câmera é igual ao do jogo:

| Jogo | Graus por contagem do mouse | FOV vertical |
|------|-----------------------------|--------------|
| CS2 | 0,022 × sensibilidade | 73,74° (90° horizontal em 4:3) |
| Valorant | 0,07 × sensibilidade | 70,53° (103° horizontal em 16:9) |

O DPI do mouse não muda a conta (é o mesmo mouse no jogo e aqui); ele só é usado para mostrar os cm/360°.

O jogo pede ao navegador o movimento "cru" do mouse (`unadjustedMovement`). Se o navegador não suportar, deixe a sensibilidade do Windows em 6/11 e desligue "Aumentar precisão do ponteiro".

## Modos

- [x] Flicks
- [ ] Tracking
- [ ] Headshot (microajustes)
- [ ] Reação
- [ ] Rotina de aquecimento encadeando os modos
- [ ] Estatísticas e progresso salvos no navegador

## Testes

```bash
node tests/sensitivity.test.mjs
```

## Estrutura

- `index.html`, `css/style.css`: interface
- `js/main.js`: cena 3D, mouse, fluxo do jogo
- `js/sensitivity.js`: conversão de sensibilidade
- `js/modes/`: um arquivo por modo de treino
- `vendor/`: Three.js r170 (licença MIT em `vendor/THREE-LICENSE`)
