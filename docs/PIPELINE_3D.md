# Recursos 3D de Pinávia

Construções simplificadas reprovadas em [[M2.5.1b]]. Imagens dos modelos originais em [[M2.5.1b-Sprites]] e direção híbrida aprovadas artisticamente em 27/12/2026. Pinávia continua padrão; resultados e integração do laboratório local ainda não comprovados no repositório.

## Sprites ambientais — padrão aprovado

- Recursos estáticos: sprite 2D ancorada em posições 3D, sem substituir terreno ou personagens animados. Manter câmera ortográfica (azimute 45°, elevação 35,264°) e direção de luz comum. Usar os originais de alta resolução para render offline, sem redução de malha obrigatória.
- Resolução inicial de exportação (maior lado, proporção preservada): casas 256 px e árvores 512 px, aprovadas pelo autor em capturas a 1080p com Nearest. Não são tetos; escolher por categoria, zoom, legibilidade, largura de banda, memória e desempenho. Preservar imagem mestre. Não impor teto universal a texturas de materiais ou atlas.
- Rota experimental alternativa: gerar diretamente uma imagem de recurso original (uma por vez) com IA, incluindo autossombra, sem cenário ou sombra projetada incorporada. Exigir fundo removível, recorte alfa limpo, projeção consistente, escala e pivô métrico. Processar e comparar com sprites de referência no laboratório. Se necessário, criar proxy de colisão/profundidade e sombra separada; imagem RGB não garante profundidade métrica. Usar render offline quando a rota direta não atender aos critérios.
- Ficha: ID, origem/licença, categoria, resolução mestre/final, dimensões XYZ, pivô, orientação, colisor, cor sRGB, máscara de sombra e profundidade/proxy (quando necessário). Validar filtro, transparência, interseções com avatar e terreno, movimentos, zoom, estabilidade e desempenho antes de substituir o mapa. Licenças Meshy Pro ainda pendentes.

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
- A máscara de contato ocupa 3,06 MiB em Pinávia (1792 × 1792, um canal, sem mipmaps). É um recurso interno de iluminação. A textura artística do terreno atual usa 256 × 256; isso não constitui um teto para recursos futuros.
- A faixa de cenário usa `forest.borderWidth` em unidades inteiras de 0 a 64 (ausente ou zero desativa). Em Pinávia, 48 unidades de cada lado cobrem a projeção no zoom de 70% até 32:9. Os 2.475 pinheiros externos usam uma sequência aleatória separada. Para testar, confira X −63,6 e Z −28,1, os quatro cantos, as cercas e a continuidade do rio.
- Objetos de até 1,8 unidade de altura ficam fora do corte de estruturas. A cobertura do poço excede a altura da base no JSON e permanece elegível.
- Os telhados vermelho e de palha usam uma área interna de 23 × 46 pixels do atlas. Ao substituir esses GLBs, confira o eixo da cumeeira, as dimensões locais, as normais e as coordenadas da faixa em `src/rendering/roof.ts`.
- Para inspecionar o barril da casa oeste, aproxime-se de X −29, Z 17. Para conferir a sombra e a oclusão dos pinheiros, visite X −21, Z 51.

Voltar ao [[INDEX]].
