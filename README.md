# MMORPGG

Protótipo single-player de um RPG 3D isométrico para navegador. O primeiro incremento (M0–M1) é um campo plano de 32 × 32 unidades, sem texturas, com um humanoide low poly provisório feito de primitivas do Three.js.

## Rodar localmente

Pré-requisitos de desenvolvimento: Node.js 22.18+ da série 22 ou Node.js 24+, npm e um navegador desktop com WebGL 2.

```bash
npm ci
npm run dev
```

Abra o endereço exibido no terminal. Use **WASD** para mover em relação à câmera. Use a **roda do mouse** sobre a cena ou os botões **− / +** para alterar o zoom. As coordenadas X e Z indicam o deslocamento mesmo no centro do terreno uniforme. A simulação pausa quando a janela perde o foco e retoma quando você volta.

## Verificar

```bash
npm test
npm run build
npm run preview
```

Os testes unitários cobrem o ponto de início, a velocidade de 4 unidades/s, a diagonal normalizada, o mapeamento WASD relativo à câmera e o comportamento nas bordas. O build verifica os tipos e gera o site em `dist/`. O preview serve o build localmente.

Para conferir a jogabilidade, caminhe nas quatro direções e em diagonal, alcance uma borda, altere o zoom e o tamanho da janela e troque de aba enquanto mantém uma tecla de movimento pressionada. Ao voltar, o avatar deve ficar parado até uma nova entrada.

## Estrutura

- `src/simulation/` aplica o movimento em passos de 50 ms e entrega snapshots. A camada pode ser testada em Node.js porque usa apenas dados e matemática.
- `src/rendering/` interpola os snapshots, atualiza o avatar e acompanha sua posição com a câmera ortográfica.
- `src/input/` traduz teclas em direções relativas à câmera. `src/ui/` apresenta as coordenadas e os controles de zoom.
- `src/data/prototype.json` concentra os parâmetros do terreno, da simulação, do personagem e da câmera.

O build usa URLs relativas para funcionar também em um subdiretório como `/MMORPGG/`.

- [Game Design Document](docs/GDD_v0.1.md)
- [Plano técnico e roadmap](docs/Plano_Tecnico_v0.1.md)
