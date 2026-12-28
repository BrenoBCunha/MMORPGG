# Catálogo de modelos · [[M2.5.8-Revisao]]

Origem e permissões em [[Creditos]]. Pipeline em [[PIPELINE_3D]]. Inventários completos em local-assets/m258r/inventory.json e trees.json.

## Estruturas Meshy AI

Dimensões locais após transformar eixos, largura × profundidade × altura em metros, antes da rotação no povoado. Vértices originais de Blender. Sem decimação ou remalha. “remesh” integra os nomes recebidos.

| Arquivo | Vértices | Triângulos | Dimensões | UV0 com sobreposição sinalizada |
|---|---:|---:|---|---:|
| Meshy_AI_Timberstone_Cottage_20261228_texture.blend | 5344 | 10688 | 7,53 × 5,12 × 9,00 | 44 |
| Meshy_AI_Timberstone_Manor_20261228_texture_remesh_quad.blend | 9296 | 18628 | 9,76 × 9,25 × 10,63 | 0 |
| Meshy_AI_Medieval_Timber_House_20261228_texture_remesh_tri.blend | 4930 | 10000 | 10,21 × 7,60 × 9,73 | 303 |
| Meshy_AI_Rustic_Timber_Cottage_20261228_texture_remesh_quad.blend | 9264 | 18556 | 10,63 × 7,56 × 7,78 | 17 |
| Meshy_AI_The_Timber_Market_Stall_20261228_texture_remesh_quad.blend | 9263 | 18718 | 6,90 × 6,03 × 4,89 | 48 |

Cottage solicitada com sufixo (1) não localizada. Reutilizados house.glb e AO2048.png da versão sem sufixo, escala 9,30/9 do Bosque anterior, porta estimada 2,25 m. Para as demais, vista ortográfica frontal de 300 px em duas unidades de origem. Vãos aproximados de 59, 61, 59 e 91 px, respectivamente, convertidos uniformemente para 2,20 m. Na banca, porta lateral e giro de 90° para orientar o toldo. Pavimentos variam conforme a arquitetura original. Alturas e contato visual aguardam avaliação.

Cada estrutura tem uma malha opaca, um material, UVMap, normais personalizadas, pivô original em zero e origem de exportação na base central. Zero arestas não manifold e zero faces abaixo de 10⁻¹² na inspeção. Segunda UV para AO 2048², sem sobreposições detectadas após correção. Cor sRGB 2048² em todas. Cottage tem normal e rugosidade/metal. Manor, Rustic e Market têm normal linear 2048² e rugosidade escalar 0,5. Medieval traz somente cor e usa normais geométricas personalizadas com rugosidade escalar padrão. Metal zero nas quatro novas. Sem inventar mapas ausentes.

## Realistic fir trees pack

realistic_fir_trees_pack_lods_gameready.glb, 50.949.520 bytes. Nove variantes com 63 malhas. Alturas antes da variação por instância. LOD3 de 20 triângulos preservado em cada uma.

| Variante | Altura m | Vértices LOD0 | Triângulos 0 / 1 / 2 |
|---|---:|---:|---|
| Grande 1 | 9,293 | 11774 | 12969 / 6633 / 3268 |
| Grande 2 | 9,229 | 8926 | 9872 / 5228 / 2506 |
| Grande 3 | 8,026 | 10700 | 11786 / 6019 / 3014 |
| Média 1 | 4,419 | 7344 | 7844 / 3856 / 1961 |
| Média 2 | 4,155 | 6370 | 6813 / 3598 / 2278 |
| Média 3 | 6,592 | 10413 | 11581 / 5266 / 2476 |
| Pequena 1 | 1,531 | 625 | 599 / 437 / 318 |
| Pequena 2 | 1,328 | 613 | 583 / 418 / 296 |
| Pequena 3 | 1,506 | 547 | 501 / 390 / 296 |

UVMap e normais importadas, materiais Bark_Mat 1024 × 2048 e Brunches_Mat 4096² com albedo, normal e metallicRoughness originais. Folhagem dupla face com alpha test e escrita de profundidade. Amostragem do alfa a cada 61 texels, cerca de 26,54% acima de 0,25, 0,32, 0,38 e 0,50. Mantido 0,38 para avaliar mipmaps à distância. Não há occlusionTexture declarada e R amostrado é branco. Aproximação de AO por vértice aplicada só à luz indireta difusa. O inventário soma 76.728 arestas não manifold, incluindo cartões abertos e costuras, sem faces degeneradas detectadas. Geometria preservada. Ver [[M2.5.8-Revisao]] para pivôs e validação.
