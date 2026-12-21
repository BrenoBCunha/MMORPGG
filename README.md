# MMORPGG

Protótipo single-player de um RPG 3D isométrico para navegador. O campo de testes mede 32 × 32 unidades, tem três obstáculos sem texturas e usa um avatar provisório com animações de repouso e caminhada.

## Rodar localmente

Pré-requisitos de desenvolvimento: Node.js 22.18+ da série 22 ou Node.js 24+, npm e um navegador desktop com WebGL 2.

```bash
npm ci
npm run dev
```

No PowerShell do Windows, use `npm.cmd ci` e `npm.cmd run dev` se a execução de scripts estiver bloqueada.

Abra o endereço exibido no terminal. Use **WASD** para mover em relação à câmera ou **clique esquerdo no chão** para caminhar até um destino. Um aro temporário marca o ponto escolhido. O personagem contorna os obstáculos quando há passagem. Se o destino estiver bloqueado ou isolado, o jogo mostra **Destino inacessível**. Outro clique muda o destino, e o movimento pelo teclado cancela a caminhada automática. A **roda do mouse** e os botões **− / +** ajustam o zoom. As coordenadas X e Z indicam o deslocamento. A perda de foco pausa a simulação e cancela a caminhada automática.

### Avatar da M2.2

O avatar padrão usa o modelo de cavaleiro do **KayKit Adventurers 2.0**, de Kay Lousberg, com atlas de 64 × 64. Os clipes `Idle_Loop` e `Walk_Loop` da **Universal Animation Library [Standard]**, de Quaternius, foram adaptados ao esqueleto e exportados como `Idle` e `Walk`. A versão do pacote sem deslocamento da raiz permite que a simulação controle a posição do personagem. O modelo KayKit e as animações Quaternius usam CC0 1.0. [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) · [Visualizador de animações do Quaternius](https://quaternius.com/animviewer.html)

Os avatares adicionais podem ser comparados no servidor de desenvolvimento sem alterar os arquivos versionados:

| Avatar | Arquivo na raiz do projeto | Parâmetro da URL |
|---|---|---|
| KayKit (padrão) | Já incluído no projeto | Nenhum |
| Anão | `local-assets/dwarf-local.glb` | `?avatar=dwarf` |
| Cavaleiro Medieval Europe Starter Pack | `local-assets/medieval-local.glb` | `?avatar=medieval` |

Crie `local-assets/` se necessário e coloque os GLBs preparados nessa pasta. O cavaleiro medieval de teste tem 774 triângulos, esqueleto original do pacote enviado, atlas de 64 × 64 e clipes do Quaternius adaptados ao esqueleto dele. O Anão usa clipes articulados próprios. Os arquivos de teste locais são ignorados pelo Git e excluídos do build de produção; a descrição de um pacote como gratuito não confirma os direitos de redistribuição. Se o avatar local não carregar, o KayKit continua disponível.

## Verificar

```bash
npm test
npm run build
npm run preview
```

Os testes unitários cobrem o ponto de início, a velocidade de 4 unidades/s, a diagonal normalizada, o mapeamento WASD, os limites do terreno, as colisões, o deslizamento lateral, as rotas acessíveis e a rejeição de destinos bloqueados ou isolados. O build verifica os tipos e gera o site em `dist/`. O preview serve o build localmente.

Para conferir a M2.1, ande contra a parede. Continue em diagonal para deslizar ao longo dela. A partir do ponto inicial, clique no chão atrás da parede e observe o desvio. Clique diretamente sobre uma caixa para verificar o aviso de destino inacessível. Experimente interromper a rota com WASD e repetir o clique após alterar o zoom.

Para conferir a M2.2, caminhe com WASD, solte as teclas e clique no chão. O avatar alterna entre repouso e caminhada conforme o personagem se desloca. Ao parar contra um obstáculo, o avatar volta ao repouso.

## Estrutura

- `src/simulation/` aplica o movimento em passos de 50 ms, resolve colisões, calcula rotas e entrega snapshots. A camada pode ser testada em Node.js porque usa apenas dados e matemática.
- `src/rendering/` interpola os snapshots, atualiza o avatar e acompanha sua posição com a câmera ortográfica.
- `src/input/` traduz teclas em direções relativas à câmera. `src/ui/` apresenta as coordenadas e os controles de zoom.
- `src/data/prototype.json` concentra os parâmetros do terreno, dos obstáculos, da simulação, do personagem e da câmera. Cada caixa tem a mesma posição e dimensões na renderização e na colisão.

O build usa URLs relativas para funcionar também em um subdiretório como `/MMORPGG/`.

- [Game Design Document](docs/GDD_v0.1.md)
- [Plano técnico e roadmap](docs/Plano_Tecnico_v0.1.md)
