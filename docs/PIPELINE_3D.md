# Recursos 3D de Pinávia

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

- Os troncos afunilam até 78% da altura da árvore. Três planos de folhagem envolvem a madeira. A oclusão da copa e do tronco usa a posição do avatar e mantém a base visível.
- A máscara de contato ocupa 1 MiB em Pinávia (1024 × 1024, um canal, sem mipmaps). É um recurso interno de iluminação. A textura artística do terreno continua limitada a 256 × 256.
- Os telhados vermelho e de palha usam uma área interna de 23 × 46 pixels do atlas. Ao substituir esses GLBs, confira o eixo da cumeeira, as dimensões locais, as normais e as coordenadas da faixa em `src/rendering/roof.ts`.
- Para inspecionar o barril da casa oeste, aproxime-se de X −29, Z 17. Para conferir a sombra e a oclusão dos pinheiros, visite X −21, Z 51.

Voltar ao [[INDEX]].
