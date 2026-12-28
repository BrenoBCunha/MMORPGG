# Recursos 3D de Pinávia

Construções simplificadas reprovadas em [[M2.5.1b]]. Geração experimental de imagens a partir dos originais em [[M2.5.1b-Sprites]]. Ambas as experiências permanecem fora do mapa.

## Anão F14

O GLB de 469.744 bytes preserva a malha de 1.994 triângulos, o atlas 64 × 64, o esqueleto e os clipes de ação originais. Apenas `Idle` (76 amostras) e `Run` (29 amostras) recebem o movimento do Quaternius adaptado na M2.2. O jogo carrega somente o GLB final do anão. Consulte [[Creditos]].

Para reproduzir a adaptação em um clone com histórico completo, execute na raiz após `npm ci`. Use Git Bash ou Bash para preservar os bytes dos arquivos binários.

```bash
git show e8b1e1d:src/assets/knight.glb > knight-source.glb
git show 250fb9d:src/assets/dwarf.glb > dwarf-source.glb
node tools/retarget-quaternius.mjs knight-source.glb dwarf-source.glb dwarf-result.glb
cmp dwarf-result.glb src/assets/dwarf.glb
```

Use os arquivos intermediários apenas para conferência. O script transfere as rotações de 18 ossos no espaço do modelo. A referência neutra das pernas evita carregar a assimetria da pose de repouso para a corrida. A altura da pelve acompanha a sola mais baixa da malha e permite uma fase aérea curta. A simulação controla XZ. O renderizador reproduz a corrida a 1,18× para a velocidade atual de 4 unidades por segundo.

## Cenário

- Os troncos afunilam até 78% da altura da árvore. Cada copa tem sete camadas radiais com 224 triângulos, variação de cor por altura e recorte alfa das texturas originais. A luz lateral quente e o preenchimento do céu diferenciam as faces. Troncos e copas são instanciados por setor de 16 unidades. A oclusão da copa e do tronco usa a posição do avatar e mantém a base visível.
- A máscara de contato ocupa 3,06 MiB em Pinávia (1792 × 1792, um canal, sem mipmaps). É um recurso interno de iluminação. A textura artística do terreno continua limitada a 256 × 256.
- A faixa de cenário usa `forest.borderWidth` em unidades inteiras de 0 a 64 (ausente ou zero desativa). Em Pinávia, 48 unidades de cada lado cobrem a projeção no zoom de 70% até 32:9. Os 2.475 pinheiros externos usam uma sequência aleatória separada. Para testar, confira X −63,6 e Z −28,1, os quatro cantos, as cercas e a continuidade do rio.
- Objetos de até 1,8 unidade de altura ficam fora do corte de estruturas. A cobertura do poço excede a altura da base no JSON e permanece elegível.
- Os telhados vermelho e de palha usam uma área interna de 23 × 46 pixels do atlas. Ao substituir esses GLBs, confira o eixo da cumeeira, as dimensões locais, as normais e as coordenadas da faixa em `src/rendering/roof.ts`.
- Para inspecionar o barril da casa oeste, aproxime-se de X −29, Z 17. Para conferir a sombra e a oclusão dos pinheiros, visite X −21, Z 51.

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
