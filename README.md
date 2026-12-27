# MMORPGG

Protótipo single-player de um RPG 3D isométrico para navegador. Pinávia (128 × 128) abre por padrão. Use `?mapa=campo` para testar o campo original de 32 × 32 e as instruções da M2.3. Consulte os [créditos dos modelos de ambiente](docs/Creditos.md).

## Rodar localmente

Pré-requisitos de desenvolvimento: Node.js 22.18+ da série 22 ou Node.js 24+, npm e um navegador desktop com WebGL 2.

```bash
npm ci
npm run dev
```

No PowerShell do Windows, use `npm.cmd ci` e `npm.cmd run dev` se a execução de scripts estiver bloqueada.

Abra o endereço exibido no terminal. Use **WASD** para mover em relação à câmera ou **clique esquerdo no chão** para caminhar até um destino. O personagem contorna obstáculos. Se o clique cair em uma área bloqueada, isolada ou além do mapa, o aro indica o ponto alcançável mais próximo. Outro clique muda o destino, e o movimento pelo teclado cancela a caminhada automática. A **roda do mouse** e os botões **− / +** ajustam o zoom. As coordenadas X e Z indicam o deslocamento. A perda de foco pausa a simulação e cancela a caminhada automática.

### Pinávia

O anão F14 de 1,40 m usa a textura original de 64 × 64 e os clipes de repouso e corrida do Quaternius adaptados ao seu esqueleto. Veja o [processo de adaptação](docs/PIPELINE_3D.md). O avatar geométrico cobre o carregamento e eventuais falhas.

Pinávia inclui 687 coníferas com colisão, arbustos, grama, terreno e água texturizados. A floresta, o rio e as vias se estendem visualmente por 48 unidades além da área jogável. As três passagens continuam fechadas por cercas. O gramado recebe sombras de contato sem acúmulo. Seis barris têm posição e colisão na planta. A câmera baixa estruturas que encobrem o anão e atenua copas em primeiro plano. Os seis GLBs medievais e as seis texturas de vegetação CC0 em `src/assets/environment/pinavia/` são carregados automaticamente.

A rocha do pacote PSX Large Terrain Rock Pack 2 tem licença restritiva para redistribuição. Para testá-la localmente, coloque `SM_RP2_Rock_2m_0.glb` em `local-assets/pinavia/` e inicie o Vite. O arquivo opcional `gltf/stone/Stone_1.glb` do PSX Nature Foliage Pack funciona na mesma pasta. Reinicie o Vite após copiar os arquivos. A produção sempre usa a rocha geométrica original. Consulte [Créditos](docs/Creditos.md).

## Editar a região da M2.3

O [campo de testes](src/data/regions/campo-teste.json) controla o cenário, as colisões e os pontos de início. Para testar a passagem bloqueada, troque `"start": "centro"` por `"start": "norte"`, salve e recarregue o jogo. A mensagem do Caminho do Norte aparece junto à barreira. Volte para `centro` após o teste.

Veja [como mover construções e gerar uma região com uma planta PNG](docs/Editar_Mapa.md). O [conversor local](http://localhost:5173/tools/mapa.html) oferece uma imagem de exemplo e funciona com o servidor de desenvolvimento ativo.

## Verificar

```bash
npm test
npm run build
npm run preview
```

Os testes unitários cobrem o ponto de início, a velocidade de 4 unidades/s, a diagonal normalizada, o mapeamento WASD, os limites do terreno, as colisões, o deslizamento lateral, as rotas acessíveis e a aproximação de destinos bloqueados ou isolados. O build verifica os tipos e gera o site em `dist/`. O preview serve o build localmente.

Para conferir a M2.1, ande contra a parede. Continue em diagonal para deslizar ao longo dela. A partir do ponto inicial, clique no chão atrás da parede e observe o desvio. Clique diretamente sobre uma caixa para conferir a parada junto à face mais próxima. Experimente interromper a rota com WASD e repetir o clique após alterar o zoom.

Para conferir a M2.2, mova-se com WASD, solte as teclas e clique no chão. O avatar alterna entre repouso e corrida conforme o deslocamento. A velocidade de navegação continua em 4 unidades/s. Ao parar contra um obstáculo, o avatar volta ao repouso.

## Estrutura

- `src/simulation/` aplica o movimento em passos de 50 ms, resolve colisões, calcula rotas e entrega snapshots. A camada pode ser testada em Node.js porque usa apenas dados e matemática.
- `src/rendering/` interpola os snapshots, atualiza o avatar e acompanha sua posição com a câmera ortográfica.
- `src/input/` traduz teclas em direções relativas à câmera. `src/ui/` apresenta as coordenadas e os controles de zoom.
- `src/data/prototype.json` concentra os parâmetros da simulação, do personagem e da câmera.
- `src/world/region.ts` valida os dados de `src/data/regions/` e cria a navegação com as mesmas dimensões usadas para desenhar os obstáculos.

O build usa URLs relativas para funcionar também em um subdiretório como `/MMORPGG/`.

- [Game Design Document](docs/GDD_v0.1.md)
- [Plano técnico e roadmap](docs/Plano_Tecnico_v0.1.md)
