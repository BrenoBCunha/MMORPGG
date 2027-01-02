# Recursos 3D de Pinávia

Construções simplificadas reprovadas em [[M2.5.1b]]. Geração experimental de imagens a partir dos originais em [[M2.5.1b-Sprites]]. Ambas as experiências permanecem fora do mapa.

## Personagens Meshy

Os três GLBs homologados ficam em `public/characters/` e o Vite os copia para `dist/characters/`. Usar o seletor ao lado do zoom. A troca mantém a raiz do avatar e a fase dos clipes, libera malha, materiais, texturas e esqueleto anteriores e ignora respostas atrasadas. A câmera e a navegação seguem a simulação. Em caso de falha, o avatar anterior permanece ativo.

| Raça | GLB | Altura | Triângulos | Bytes | Cadência a 4 unidades/s |
| --- | --- | --- | --- | --- | --- |
| Anão (padrão) | dwarf.glb | 1,40 m | 1.454 | 249.340 | 1,14× |
| Humano | human.glb | 1,80 m | 1.430 | 234.860 | 1,14× |
| Elfo | elf.glb | 1,85 m | 1.370 | 233.672 | 1,14× |

Um PNG de 256 × 256 por personagem. Nearest Neighbor na ampliação e mipmap mais próximo na redução. Somente os três GLBs finais têm autorização de distribuição no GitHub e Pages. Consultar [[Creditos]].

### Reprodução

Manter as fontes com rig e a biblioteca de animação em `local-assets/characters/`. Comparar os derivados com os GLBs publicados antes de substituí-los. A fonte do anão é Meshy_AI_Braided_Giant_20261229_animate.glb. A biblioteca local quaternius.glb contém apenas a hierarquia de referência e os clipes Idle e Run da adaptação M2.2. Com Node, dependências do projeto e Python com Pillow (variável PYTHON para selecionar o executável), executar na raiz.

```bash
cd local-assets/characters
node ../../tools/retarget-quaternius.mjs quaternius.glb Meshy_AI_Bald_Warrior_Portrait_20261230_animate.glb human.glb
node ../../tools/retarget-quaternius.mjs quaternius.glb Meshy_AI_model_20261230_animate.glb elf.glb
```

O adaptador Mixamo corrige a pose de referência e a orientação dos membros antes de transferir 18 rotações globais. A altura dos quadris acompanha o apoio da malha deformada. Na corrida do humano e do elfo, o arco das pernas diminui conforme a distância do quadril ao tornozelo. A flexão do joelho deixa espaço para os dedos durante o retorno do pé. A pelve acompanha a curva do Quaternius durante o voo. Os tempos das chaves distribuem mais tempo no apoio e menos na abertura máxima das pernas. Isso permite manter a cadência do anão sem acelerar o recuo do pé apoiado. A duração do ciclo permanece a mesma nas trocas de raça. O misturador corrige a penetração das solas nas transições. Apenas a simulação move a raiz em XZ. Os testes de aparência usam os GLBs versionados, inclusive no CI.

## Cenário

- Os troncos afunilam até 78% da altura da árvore. Cada copa tem sete camadas radiais com 224 triângulos, variação de cor por altura e recorte alfa das texturas originais. A luz lateral quente e o preenchimento do céu diferenciam as faces. Troncos e copas são instanciados por setor de 16 unidades. A oclusão da copa e do tronco usa a posição do avatar e mantém a base visível.
- A máscara de contato ocupa 3,06 MiB em Pinávia (1792 × 1792, um canal, sem mipmaps). É um recurso interno de iluminação. A textura artística do terreno continua limitada a 256 × 256.
- A faixa de cenário usa `forest.borderWidth` em unidades inteiras de 0 a 64 (ausente ou zero desativa). Em Pinávia, 48 unidades de cada lado cobrem a projeção no zoom de 70% até 32:9. Os 2.475 pinheiros externos usam uma sequência aleatória separada. Para testar, confira X −63,6 e Z −28,1, os quatro cantos, as cercas e a continuidade do rio.
- Objetos de até 1,8 unidade de altura ficam fora do corte de estruturas. A cobertura do poço excede a altura da base no JSON e permanece elegível.
- Os telhados vermelho e de palha usam uma área interna de 23 × 46 pixels do atlas. Ao substituir esses GLBs, confira o eixo da cumeeira, as dimensões locais, as normais e as coordenadas da faixa em `src/rendering/roof.ts`.
- Para inspecionar o barril da casa oeste, aproxime-se de X −29, Z 17. Para conferir a sombra e a oclusão dos pinheiros, visite X −21, Z 51.

## Pipeline automatizado de bibliotecas 3D ([[M2.7.3e-R3.1c]] e [[M2.7.3e-R3.1d]])

Para preparar pacotes locais (`.blend`, `.glb`/`.gltf`, `.fbx`, `.obj`, `.zip`) em GLBs compatíveis com o importador R3.1 e gerar bibliotecas `world-forge-glb-v1` com deduplicação por hash, utilize a interface desktop `ForgeAssetConverter.cmd` ([[M2.7.3e-R3.1d]], [forge_asset_converter.py](../tools/forge_asset_converter.py)) ou a CLI [forge_prepare.py](../tools/forge_prepare.py) junto ao worker [forge_blender.py](../tools/forge_blender.py) (`blender -b --factory-startup --disable-autoexec`). Perfis disponíveis: `objects` (até 256 px) e `rocks` (até 2048 px). Comandos completos, auditoria de licenças e bloqueio de pacotes privados constam em [[M2.7.3e-R3.1c]] e [[M2.7.3e-R3.1d]].

Voltar ao [[INDEX]].

## [[M2.5.8-Revisao]] · Execução privada

Na raiz, manter o Bosque anterior com SHA-256 verificado por build.py, o GLB e AO aprovados em local-assets/m257 e os originais de [[Catalogo_M258]] em local-assets. Usar Blender 5.3.1, Cycles OptiX, 32 amostras e margem de quatro texels. O preparo lê os BLEND sem autoexec, transforma coordenadas para metros, preserva UV0 e exporta GLB com UV1 para AO após checagem de sobreposição. AO PNG separado no canal UV1 do material Three. Inspeção das árvores em Blender, GLB original embutido e transformação dos vértices em memória no carregamento. O HTML depende de nomes internos do bundle antigo, por isso outra versão exige revisar os pontos de integração.

```powershell
& 'D:/Blender 5.3/blender.exe' -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m258r/prepare.py
python tools/m258r/build.py
$env:NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
node tools/m258r/check.cjs
```

Usar Playwright com Edge. Rodar separadamente com DPR=2 para alta densidade, OLD=1 para reproduzir o near original ou BENCH=1 para gerar results.json. Sem variáveis, inclui caminhada prolongada. Exclusão pelo .gitignore e .graphifyignore de local-assets deve ser mantida.

## Modelos estáticos locais do World Forge

Preparação de amostras, validação de GLB e transferência entre perfis em [[M2.7.3e-R3.1]]. Em [[Creditos]], conferir os direitos de cada fornecedor antes da distribuição. O script de amostras não aplica Decimate ou remesh.

## Manutenção de local-assets

Em 28/12/2026, o inventário local passou de 1.741 arquivos (7.829.990.624 bytes) para 557 (4.566.472.369 bytes). Removidos 1.184 arquivos, 3.263.518.255 bytes (41,68%). O espaço livre do volume aumentou 3.266.203.648 bytes durante a operação. Essa medida inclui alocação do sistema de arquivos e possível atividade concorrente. O Git ignora a pasta inteira. Nenhum link ou junction encontrado.

| Classe | Decisão e evidência |
|---|---|
| A | Preservados personagens, fontes aprovadas, sprites, profundidade, oito recortes solares, registros, licenças e base M2.5.9r. Os sete HTMLs privados têm funções distintas na reprodução ou comparação. Cinco têm SHA-256 fixado nos scripts e conferido. |
| B | Mantidos Timberstone, fontes únicas de IA, pacotes de comparação e bibliotecas históricas. Os 40 GLBs de `m259r/glb` são destinos do catálogo local e entradas de validação. |
| C | 902 extrações de `m259/src` (1.378,01 MiB) e 124 de `audit251a` (952,70 MiB) conferidas por caminho e SHA-256 contra os ZIPs lidos integralmente. Preservados avisos de licença. Removidos também o ZIP redundante de pinheiro (741,43 MiB), 154 derivados rejeitados de [[M2.5.1b]] (37,00 MiB) e três caches OptiX (3,19 MiB). |
| D | Aguardam autorização o BLEND exclusivo de Timberhaven em `m2.5/construcoes` e as duas imagens `audit251a/Timberhaven*.png` (7.245.640 bytes). Fonte rejeitada sem cópia confirmada. Preservar a ficha JSON e os painéis históricos. |

O SHA-256 de cada arquivo restante coincidiu com a leitura inicial. Os 19 membros de `pine_tree_01_2k.blend.zip` coincidiram por nome e conteúdo, com datas internas diferentes. A ficha de [[M2.5.1a]] registra o ZIP retirado de `m2.5/vegetacao` (`39f6ad73583887c293586819ab787cfa8e7646f801eabb811059f32a6761554e`). O ZIP mantido na raiz de `local-assets` para o inventário tem SHA-256 `bdfc140a2e1e56e85ced8e4f05a6087b9ebbd0fa8d6eed551ac4edc649d8f036`.

### Reprodução após limpeza

Os HTMLs funcionam de forma autocontida. Para regenerar derivados, reservar espaço para as extrações e usar apenas os pacotes locais conferidos.

- **M2.5.9 e M2.5.9r** — executar primeiro a etapa `inventory` abaixo para repor `m259/src` antes de gerar profundidade, catálogo, HTML M2.5.9 ou recortes com `sun.py`. Para apenas os recortes, basta extrair `fir_tree_01_2k.blend.zip` e `pine_tree_01_2k.blend.zip` da raiz em `m259/src/<nome sem .zip>/`, mantendo a árvore interna.
- **[[M2.5.1b-Sprites]]** — extrair o mesmo ZIP do pinheiro da raiz e os ZIPs de `fern_02_2k.blend` e `grass_medium_01_2k.blend` de `m2.5/vegetacao` em `audit251a/<nome sem .zip>/`. Para repetir a auditoria completa, seguir o mesmo padrão para os demais ZIPs de `m2.5`.
- **[[M2.5.1b]]** — executar a sequência completa da nota antes de refazer a revisão das simplificações. As referências, os dois GLBs selecionados, as vistas usadas em `sprite_boards.py`, métricas e painéis continuam disponíveis.

## [[M2.5.9]] · PSX aprimorada

Com os ZIP originais na raiz de local-assets e o HTML de [[M2.5.8-Revisao]] intacto, executar a partir do checkout. Blender 5.3.1 com OptiX. O laboratório depende desse bundle identificado por SHA-256. Artefatos locais em local-assets/m259, fora de Git e Graphify.

```powershell
foreach ($stage in 'inventory','depth','low','materials','buildings','library') {
  & 'D:/Blender 5.3/blender.exe' -b --factory-startup --disable-autoexec --python-exit-code 1 -P "tools/m259/$stage.py"
  if ($LASTEXITCODE) { throw $stage }
}
python tools/m259/build.py
python tools/m259/catalog.py
$env:NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
node tools/m259/check.cjs
node tools/m259/check.cjs b
node tools/m259/check.cjs bench
node tools/m259/check.cjs b bench
Copy-Item local-assets/m259/architecture.json local-assets/m259/architecture-first.json
node tools/m259/check.cjs b bench
node tools/m259/check.cjs b paired
python tools/m259/metrics.py
```

**Vegetação.** sources.json e low.json registram malhas, UVs e dimensões. Cycles, oito amostras, fundo transparente, sol 2,94, céu difuso e oclusão pelo transporte de luz. Rotação em torno do tronco antes da projeção. Para cada entrada de depth.json, a câmera está a 60 m da origem na direção isométrica. width/span e cx/cy em metros descrevem o quadro relativo à base. Z linear da primeira superfície válida é codificado em R e G de um PNG de dados, com zero reservado ao fundo. Offset ao longo do eixo de vista em metros = ((256 R + G − 16384) / 32767 − 0,5) × altura alvo, com R e G em bytes. Amostrar cor e Z no mesmo texel, sem mipmaps nas capturas. O shader calcula gl_FragDepth e compara com a profundidade isolada do avatar. A árvore inteira muda de escala uniformemente para a altura do exemplar no mapa. A captura de origem é 64 ou 80 px/m, a densidade efetiva muda quando se redimensiona o exemplar.

**Arquitetura.** modules.json classifica as 193 peças GLB e as 66 malhas do kit Retro, incluindo eixos locais. Seleção manual dos módulos Retro, normalização da caixa local, pivôs de montagem e UV plana de repetição a cada 2 m. As peças de suporte, vãos e mobiliário são combinadas por material no GLB de cada estrutura. A cena Pinavia-M259-Modulos.blend inclui a versão 128 com imagens empacotadas. Os GLBs do laboratório recebem os mapas no carregamento pelo nome de material. O HTML compartilha seis materiais entre cinco estruturas e conserva a Timberstone independente. buildings.json registra dimensões e triângulos.

## M2.5.9r · Biblioteca e projeções solares

Antes de executar `sun.py`, consultar [[#Manutenção de local-assets]].

Executar na raiz, com Blender 5.3, Cycles OptiX neste ambiente, Python 3, Node com Playwright acessível e Edge. Manter os dois HTMLs privados da M2.5.9 intactos (SHA-256 conferido), as fontes de tools/m259/depth.py, o inventário m258r/results.json e os dez BLEND em local-assets/m259r/architecture. As saídas locais são regeneráveis. Fazer cópia antes de reeditar derivados manualmente.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m259r/survey.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m259r/modules.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m259r/sun.py
python tools/m259r/build.py
node tools/m259r/check.cjs
python tools/m259r/catalog.py
node tools/m259r/check.cjs bench old
node tools/m259r/check.cjs bench
node tools/m259r/check.cjs paired
```

survey.json contém ilhas, caixas e diagnósticos. modules.py usa intervalos medidos do centro das ilhas no eixo Y para A01/B01 e X para as outras pranchas. Rever limites ao trocar fontes. Vértices transformados na cópia, UV e imagem mantidas. O catálogo valida índices, normais, UV e imagem embutida. O teste exporta placements.json em coordenadas locais de cada edificação. O posicionamento global está em village.js.

sun.py reutiliza seleção e orientação do bake anterior sob outro eixo de vista. sun.json registra centro e extensão em alturas do exemplar. Regenerar e rever a base de projeção em forest.js se mudar o sol. build.py incorpora o kit, máscaras e capturas no HTML. Ver [[M2.5.9-Revisao]] e [[Creditos]].

## M2.5.10 · Captura de arquitetura

Ver [[M2.5.10]] e [[Creditos]]. Executar na raiz com Blender 5.3, Cycles OptiX, Python e a revisão privada preservada. Conferir espaço livre. A inspeção gera perfis e JSON temporários fora de sources. Examinar fachadas e seções baixas antes de ajustar a tabela plans. Uma malha geometry_0 por arquivo, eixo vertical Z, fachada para −Y. Origem nova no centro inferior da caixa. A conversão Blender → Three é (x,z,−y). Rotação atual zero. Para outra orientação, girar a geometria sobre o pivô antes de projetar ambas as vistas, rever colisores e gravar outra identificação.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m2510/inspect_models.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m2510/bake.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m2510/bake.py -- --calibrate
python tools/m2510/build.py --compact
node tools/m2510/check.cjs
node tools/m2510/check.cjs edges
node tools/m2510/check.cjs art
node tools/m2510/check.cjs grades
```

O teste usa Playwright e Edge. PLAYWRIGHT pode indicar a pasta do pacote Node. O bake lê o bloco de iluminação e passe Z de tools/m259/depth.py. Cada fonte abre isoladamente sem salvar. AO de 0,58 m misturado a 32%, 24 amostras, fundo transparente. Câmera ortográfica a 60 m no eixo (1,−1,1) normalizado. Cor e Z saem juntos a 96 px/m. Extensões arredondadas a múltiplos de 12 pixels permitem 64 e 80 inteiros pelo mesmo índice de vizinho mais próximo. EXR temporário removido após leitura. O sol usa (−24,−18,31) a 48 px/m.

Em processed, cada JSON guarda pivô original, escala, dimensões XYZ do jogo, posição XZ, enterro, caixas locais [x,z,largura,profundidade], porta, enquadramento, resoluções e intervalo em metros. A âncora na imagem a partir do topo é (0,5 − cx/width, 0,5 + cy/span). Código linear RG = 256R + G, zero inválido, distância em direção à câmera = mínimo + (código − 1) × amplitude / 65534. Erro de arredondamento inferior a 0,1 mm nos intervalos atuais, fora erros de amostragem. Shader sem conversão sRGB no Z. Desde [[M2.5.10-Revisao]], ler o PNG Standard como bytes já codificados, sem nova curva. A textura de cor usa sRGB no Three.js, sem multiplicador de exposição.

build.py confere o SHA-256 do HTML M2.5.9r, retira o kit e atlas antigos e compartilha os PNGs em processed/sprites.js para abertura direta por file://. --compact compara os bytes antes de remover os PNGs soltos. Para extrair todos, usar `python tools/m2510/build.py --extract`. Antes de recapturar só um modelo, extrair o conjunto, refazer a inspeção e acrescentar por exemplo `-- Casa_02` ao comando de bake. Recompactar ao terminar. Mudanças só na montagem aceitam `python tools/m2510/build.py` com o pacote existente. Não distribuir o pacote.

Em [[M2.5.10-Revisao2]], para trabalhar a partir do pacote existente, usar `python tools/m2510/build.py --extract`. A opção `-- --color-only` regenera a referência A. Para manter A intacta e recapturar B e a máscara de contato, usar apenas `-- --calibrate`, acrescentando um identificador se necessário. C compartilha B. Ambas as opções reutilizam os JSON finais e o alfa anterior. Não usar após trocar a malha, o enquadramento ou a transparência. Recompactar com `python tools/m2510/build.py --compact`.

Para diagnosticar a Casa_02, acrescentar `-- --diagnose Casa_02` ao comando de bake. Após calibrar a mesma casa, executar `tools/m2510/measure.py` pelo Blender com os PNGs ainda extraídos. Ele compara amostras registradas da projeção. As imagens temporárias Casa_02_Standard, Casa_02_AgX e Casa_02_unlit na raiz do laboratório podem ser descartadas depois da leitura. O teste `rgb` confere a amostragem linear de A e B nas três densidades. O teste `art` compara pixels mantendo o enquadramento. O teste `grades` mede as cores em ordem direta e inversa.

## Ambientação local de M2.5.11

O método de [[M2.5.10-Revisao2]] foi aprovado. Usar estruturas a 96 px/m, profundidade B e cor C. O ajuste de 22% foi aprovado e integrado. Ver [[M2.5.11]] e [[Creditos]].

Da raiz, com Blender 5.3 em modo de fundo, usar `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/m2511/inspect_models.py`. Repetir com `library.py`. Para refazer capturas, usar o mesmo comando com `bake.py -- Casa_03`, substituindo pelo identificador de cada estrutura, uma de cada vez. Para o ambiente, usar `bake.py -- environment` ou acrescentar os identificadores desejados. Preservar `tools/m2510`, que fornece a câmera, o rig Cycles e o cálculo de contato. Fontes em `local-assets/environment/sources`. Criar `local-assets/m2511/processed` antes de uma produção do zero.

A câmera ortográfica usa (1, −1, 1) no Blender e a luz de recorte (−24, −18, 31). Sol 3,12, ambiente 0,29, exposição −0,13 EV e AO próprio de 0,46 a 58 cm. O PNG sRGB e o Z linear em RG16 usam a mesma grade. O recorte solar usa 48 px/m. A redução experimental para 64/80 usa o mesmo texel de origem para cor e Z. As máscaras arquitetônicas usam seções de 24 m a 32 px/m. Posição, colisores e acessos ficam em `placements.json`. O catálogo detalha as escalas.

`python tools/m2511/build.py` recompõe o laboratório sem chamar Blender. O SHA protege contra mudanças incompatíveis no HTML r2. Com `--share`, os dois laboratórios leem o mesmo `m2510/processed/bosque.js`. Manter também `sprites.js`. Com `--compact`, só remove PNG gerados se os bytes já estiverem conferidos no pacote. Com `--extract`, recupera os PNG ausentes. Executar `node tools/m2511/check.cjs` com Edge e Playwright instalados ou definir PLAYWRIGHT com o caminho do módulo. O teste grava os resultados conforme a seção de execução consolidada. A opção `quick` apenas diagnostica a abertura e as rotas.

## Execução consolidada de Pinávia

Com as dependências do lockfile instaladas, usar `npm run dev` ou `npm run build` seguido de `npm run preview` localmente. Manter o servidor restrito ao computador local. O middleware de Vite transmite os três objetos JSON de [[Catalogo_M2511]] sem executar os scripts e lê seis mapas WebP do HTML aprovado. Os identificadores desses mapas pertencem à exportação M2.5.11. Revalidar o extrator se a exportação mudar. A aplicação usa os módulos de `src`, sem importar o código do HTML.

O build não copia os pacotes para `dist`. Um clone sem a arte abre um aviso com acesso explícito a `?mapa=campo`. Para executar Pinávia são necessários os quatro arquivos privados e uma reinicialização do Vite. Restrições em [[Creditos]]. O HTML permanece independente, com o painel original.

Com Playwright e Edge disponíveis, rodar `node tools/m2511/check.cjs shots` sem TARGET para o laboratório, depois com TARGET igual à URL local de desenvolvimento para o jogo. PLAYWRIGHT pode indicar a instalação do módulo Node. Resultados e capturas ficam em `.pinavia.local/checks`, fora do Git e do Graphify. O teste alterna configurações e compara pixels, rotas, minimapa, WASD, clique e três cenas. Ver [[Armazenamento_M2511]] para a auditoria de disco.
