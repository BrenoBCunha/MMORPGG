# MMORPGG

Protótipo single-player de um RPG 3D isométrico para navegador. O primeiro incremento (M0–M1) é um campo plano de 32 × 32 unidades, sem texturas, com um humanoide low poly provisório feito de primitivas do Three.js.

## Rodar localmente

Pré-requisitos de desenvolvimento: Node.js 22.18+ da série 22 ou Node.js 24+, npm e um navegador desktop com WebGL 2.

```bash
npm ci
npm run dev
```

No PowerShell do Windows, use `npm.cmd ci` e `npm.cmd run dev` se a execução de scripts estiver bloqueada.

Abra o endereço exibido no terminal. Use **WASD** para mover em relação à câmera ou **clique esquerdo no chão** para caminhar até um destino. Um aro temporário marca o ponto escolhido. Outro clique muda o destino e o movimento pelo teclado cancela a caminhada automática. Use a **roda do mouse** sobre a cena ou os botões **− / +** para alterar o zoom. As coordenadas X e Z indicam o deslocamento mesmo no centro do terreno uniforme. A perda de foco pausa a simulação e cancela a caminhada automática.

## Verificar

```bash
npm test
npm run build
npm run preview
```

Os testes unitários cobrem o ponto de início, a velocidade de 4 unidades/s, a diagonal normalizada, o mapeamento WASD relativo à câmera, os limites do terreno, a chegada exata ao destino, o redirecionamento e o cancelamento da caminhada automática. O build verifica os tipos e gera o site em `dist/`. O preview serve o build localmente.

Para conferir a jogabilidade, caminhe nas quatro direções e em diagonal, clique em diferentes pontos do chão, mude o destino durante o trajeto e use WASD para interrompê-lo. Confira a chegada às bordas e repita os cliques com diferentes níveis de zoom e tamanhos de janela. Troque de aba durante o movimento por teclado ou mouse. Ao voltar, o avatar deve ficar parado até uma nova entrada.

## Estrutura

- `src/simulation/` aplica o movimento em passos de 50 ms e entrega snapshots. A camada pode ser testada em Node.js porque usa apenas dados e matemática.
- `src/rendering/` interpola os snapshots, atualiza o avatar e acompanha sua posição com a câmera ortográfica.
- `src/input/` traduz teclas em direções relativas à câmera. `src/ui/` apresenta as coordenadas e os controles de zoom.
- `src/data/prototype.json` concentra os parâmetros do terreno, da simulação, do personagem e da câmera.

O build usa URLs relativas para funcionar também em um subdiretório como `/MMORPGG/`.

- [Game Design Document](docs/GDD_v0.1.md)
- [Plano técnico e roadmap](docs/Plano_Tecnico_v0.1.md)
