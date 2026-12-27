# Como editar o campo de testes

O jogo inicia em **Pinávia**. Edite `src/data/regions/pinavia.json`. A planta forneceu terreno, obstáculos, início e saídas. A versão enriquecida inclui árvores com colisão, torre, poço e ponte visual no vão entre os dois trechos de água. O conversor gera apenas a base.

O bloco opcional `forest` mantém os troncos manuais da planta e gera os demais antes de calcular as colisões. A mesma `seed` reproduz a distribuição. Ajuste `spacing` (mínimo 2), `minHeight`, `maxHeight` e as probabilidades de cada área em `forestChance` (bosque) e `meadowChance` (prado). A geração reserva os caminhos, a ponte, os inícios, as construções e as saídas. `grassChance` e `bushChance` controlam vegetação baixa sem colisão. Use valores de 0 a 1 para as probabilidades.

Use [campo original](http://localhost:5173/?mapa=campo) para os exercícios com campo-teste.json.

Na M2.3, a região é um terreno plano. As construções aparecem como blocos sólidos para testar distâncias, passagens e rotas antes de criar os modelos da M2.4. Uma única descrição controla o que o jogador vê, onde ele pode passar e como contorna obstáculos.

No PowerShell, abra a pasta do projeto e execute `npm.cmd run dev`. Na primeira instalação, execute `npm.cmd ci` antes. Use a porta indicada pelo Vite se for diferente de 5173.

## Piloto experimental da M2.4

No [conversor](http://localhost:5173/tools/mapa.html), clique em **Carregar piloto 64 × 64** e **Testar no jogo**. A prévia fica na aba atual durante a sessão. Abra a raiz do jogo para voltar ao JSON original. Para conservar a planta, baixe o PNG antes de jogar. O botão do piloto substitui a prévia atual.

Saia da praça no sudoeste, siga a estrada para leste e vire ao norte. Cruze a faixa de terra entre os dois trechos de água, atravesse o bosque e vire à direita rumo à Ruína da Vigília. O caminho ao norte permanece fechado.

## Mover uma construção ou mudar a altura

1. Abra [campo-teste.json](../src/data/regions/campo-teste.json) no editor de código. Faça uma cópia de segurança antes de editar.
2. Procure o objeto de ID `muro` dentro de `objects`. Troque apenas o `x` dele de `0` para `2`.
3. Salve e recarregue o [jogo local](http://localhost:5173/). Clique ao lado do muro e depois atrás dele. Confira se o personagem contorna a nova posição.
4. Para adicionar uma construção, insira uma vírgula após o último objeto da lista e cole o bloco abaixo antes do `]` de `objects`.

```json
{ "id": "casa-01", "x": -6, "z": -6, "width": 4, "depth": 3, "height": 2.5 }
```

| Campo | Efeito |
|---|---|
| `halfSize` | Metade do lado do terreno. O valor 16 cria uma região de 32 × 32 com centro em (0, 0). |
| `x`, `z` | Centro da construção. X aumenta para leste e Z aumenta para sul na planta vista de cima. A câmera do jogo é inclinada. |
| `width`, `depth`, `height` | Largura em X, profundidade em Z e altura visual. A colisão usa a largura e a profundidade. |
| `spawns`, `start` | Pontos iniciais e ID escolhido. Experimente `"start": "norte"` no mapa original. |
| `exits` | Passagens bloqueadas com nome e aviso de proximidade. Mantenha `enabled` igual a `false`. |

Cada elemento precisa de um ID único. Deixe todos os pontos de início livres, inclusive os inativos. Reserve pelo menos uma unidade de largura para passar entre caixas. Para validar as alterações, rode `npm.cmd test` e `npm.cmd run build`. A versão de produção incorpora o JSON durante o build.

## Gerar uma região com uma planta PNG

1. Abra o [conversor local](http://localhost:5173/tools/mapa.html) e clique em **Baixar PNG da prévia**. A planta é uma aproximação do campo atual em pixels inteiros.
2. Abra o PNG no Paint ou em outro editor de pixels. Aumente o zoom, mantenha o tamanho original e use o lápis de 1 pixel. Desenhe de cima, com o norte no topo e o leste à direita.
3. Use somente as cores opacas da tabela. Salve em PNG, sem transparência, suavização ou compressão com perdas.
4. Importe a imagem no conversor, confira a prévia e clique em **Baixar campo-teste.json**.
5. Guarde o JSON anterior. O arquivo novo **substitui a região inteira**, incluindo nomes, alturas e pontos de início ajustados à mão. Coloque-o em `src/data/regions/campo-teste.json` e recarregue o jogo.

| Cor exata | Como desenhar | Resultado |
|---|---|---|
| Gramado `#80CC60` | Forma livre | Livre |
| Bosque `#206040` | Forma livre | Livre |
| Estrada `#996633` | Forma livre | Livre |
| Água `#00CCFF` | Retângulos | Bloqueada |
| Rocha `#000000` | Retângulos | Bloqueada |
| Casa `#FF8800` | Retângulos | Bloqueada |
| Ruína `#9900CC` | Retângulos | Bloqueada |
| Branco `#FFFFFF` | Fundo e corredores | Chão livre |
| Vermelho `#FF0000` | Retângulos preenchidos | Blocos sólidos com altura 1,5 |
| Azul `#0000FF` | Exatamente um pixel no mapa | Posição inicial |
| Amarelo `#FFFF00` | Retângulos preenchidos | Passagens bloqueadas com altura 1,2 |

Use **32 × 32, 64 × 64 ou 128 × 128 pixels**. Um pixel equivale a uma unidade de terreno. O PNG é uma planta de dados, independente da resolução das texturas artísticas. Deixe um intervalo branco entre retângulos da mesma cor. Para o protótipo, o conversor aceita até 80 blocos e saídas no total. O processamento ocorre no navegador e o conversor só está disponível em desenvolvimento.

**Primeiro exercício.** No PNG de exemplo, desenhe um retângulo vermelho de 4 × 3 pixels no canto superior esquerdo, deixando duas linhas e duas colunas brancas até a borda. Depois de importar, confira se a prévia indica quatro blocos e uma saída. Teste o caminho ao redor da nova construção.

## Usar uma ilustração como referência

Para planejar o próximo recorte, envie uma imagem de cima ou foto de um rascunho com uma legenda. Indique o norte, a escala aproximada, o ponto inicial, as saídas, as construções e os caminhos livres. Se houver água ou vegetação, marque os trechos que bloqueiam a passagem. Uma ilustração livre precisa ser interpretada e simplificada para a planta de cores exatas. Estradas, árvores, telhados, interiores e relevo ainda dependem da criação do cenário.
