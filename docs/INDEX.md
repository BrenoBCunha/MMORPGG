# Índice do projeto MMORPG

Ponto de entrada do vault Obsidian e de agentes. As notas abaixo são os documentos canônicos; não crie cópias de seu conteúdo.

- [[Migracao_Windows]] — backup privado incremental, bibliotecas do World Forge e recuperação do ambiente.
- [[STATUS]] — estado atual do protótipo e próxima etapa.
- [[GDD_v0.1]] — visão, mundo, combate, progressão, direção artística e escopo (seções 1–10).
- [[Plano_Tecnico_v0.1]] — stack, arquitetura, regras técnicas, roadmap, testes e registros M2 (seções 2–8).
- [[Editar_Mapa]] — ferramenta de edição de mapas, formato e fluxo de trabalho.
- [[Creditos]] — origem/licenças dos modelos.
- [[M2.5.1a]] — inventário, miniaturas locais e seleção de arte ambiental.
- [[M2.5.1b]] — processamento, comparativos e validação das casas.
- [[M2.5.1b-Sprites]] — revisão experimental com pré-renderização local no Cycles.
- [[M2.5.1c.1]] — Laboratório Híbrido, controles, comparações e medições.
- [[M2.5.7]] — Timberstone 3D, baking e pixelização no Bosque v4. Laboratório local.
- [[M2.5.9]] — PSX aprimorada, comparativos de vegetação e arquitetura modular.
- [[M2.5.9-Revisao]] — floresta Depth combinada, sombras solares e 40 módulos de Pinávia.
- [[M2.5.10]] — Pinávia privada, quatro estruturas pré-renderizadas, profundidade A/B e corredores de visibilidade.
- [[M2.5.10-Revisao]] — correção de sRGB e oclusão arquitetônica no mesmo laboratório.
- [[M2.5.10-Revisao2]] — calibração de cor A/B/C e contato com o terreno por seções da malha.
- [[M2.5.11]] — Pinávia padrão aprovada.
- [[M2.7.3e-R3.1e.1]] — diagnóstico do Pages, auto-seleção de subcategorias e importação coletiva de bibliotecas e múltiplos GLBs.
- [[M2.7.3e-R3.1e]] — organização de bibliotecas personalizadas no WorldForge, persistência de subcategorias e ajuste de janela/DPI do Forge Asset Converter.
- [[M2.7.3e-R3.1d.1]] — licenciamento em 4 níveis (A–D), autorização Animpic POLY Medieval Camp, correção da troca de pacotes e migração segura de IDs.
- [[M2.7.3e-R3.1d]] — Forge Asset Converter (interface desktop Python/Tkinter, launcher Windows e metadados de biblioteca).
- [[M2.7.3e-R3.1c]] — pipeline automatizado Python/Blender para preparação de bibliotecas 3D `world-forge-glb-v1`.
- [[M2.7.3e-R3.1]] — importação de GLB estático, biblioteca persistente e mapas portáteis.
- [[M2.7.3e-R3]] — Rochas 3D, formações em escarpas e colisão local.
- [[M2.7.3e-R2]] — auditoria dos 9 Depth Impostors e liberdade de orientação em 3D instanciado para seis objetos.
- [[M2.7.3e-R1]] — controles deslizantes de escala e orientação, atalho Ctrl+C e histórico atômico.
- [[M2.7.3e]] — objetos, decoração, movimentação e duplicação coletiva e demonstração de 64 m.
- [[M2.7.3d]] — seleção múltipla, pincel de vegetação, borracha, demonstração e ensaios de escala.
- [[M2.7.3c]] — vegetação individual em cinco subcategorias, colisões por tronco e demonstração de 64 m.
- [[M2.7.3b]] — oito estruturas, implantação contínua, escala e demonstração de 64 m.
- [[M2.7.3a]] — catálogo, implantação, validação de objetos e demonstração de 32 m.
- [[M2.7.2-R3.3]] — rampas diagonais do contorno B e mapa de demonstração.
- [[M2.7.2-R3.2b]] — conexão automática de rampas perpendiculares e validação do relevo.
- [[M2.7.2-R3.2a.2]] — correção das junções entre rampas adaptativas e escarpas.
- [[M2.7.2-R3.2a.1]] — largura adaptativa, ombros e comparação dos patamares.
- [[M2.7.2-R3.2a]] — rampas ancoradas na borda, pistas paralelas e comparativo.
- [[M2.7.2-R3.1]] — contornos diagonais, continuidade das escarpas e comparação A/B.
- [[M2.7.2-R2.2]] — importação de texturas, IndexedDB e mapas portáteis.
- [[M2.7.2-R2.1]] — biblioteca interna, paletas e escalas de materiais.
- [[M2.7.2-R1.2]] — pincel circular livre e comparação com o quadrado.
- [[M2.7.2-R1.1]] — suavização e irregularidade das bordas de solo e rampas.
- [[M2.7.2-R1]] — pincéis métricos e pintura parcial de rampas.
- [[M2.7.2]] — pintura de solo, escarpas e rampas, cotas experimentais de −6 a 18 m.
- [[M2.7.1]] — editor de relevo, histórico, importação e teste jogável.
- [[M2.7.0]] — World Forge, formato das regiões, catálogo e prova jogável.
- [[M2.6.4-R3]] — correção homologada de materiais nos cantos e nas laterais das rampas, com comparativos.
- [[M2.6.4-R2]] — retorno ao relevo interpolado com rampas de 6 m. Histórico em [[M2.6.4]] e [[M2.6.4-R]].
- [[M2.6.1-R]] — revisão de relevo e hidrografia no Pages, com comparativos. [[M2.6.1]] registra o ensaio anterior.
- [[Catalogo_M2511]] e [[Armazenamento_M2511]] — recursos ativos, preservação e inventário.
- [[M2.5.8-Revisao]] — laboratório integral, validação e [[Catalogo_M258]].
- [[M2.5.8]] — Pinávia Bosque com pinheiros 3D e casas em escala humana.
- [[SKILLS]] — catálogo e utilização das skills do projeto.
- [[GRAPHIFY]] — instalação, indexação, atualização e consulta do grafo.

## Localizar código sem varrer o repositório

| Tema | Entrada principal | Testes relacionados |
|---|---|---|
| Inicialização | [main.ts](../src/main.ts) | — |
| Movimento, colisão, rotas | [game-session.ts](../src/simulation/game-session.ts), [navigation.ts](../src/simulation/navigation.ts) | [movement](../tests/movement.test.ts), [navigation](../tests/navigation.test.ts) |
| Controles | [keyboard.ts](../src/input/keyboard.ts), [movement.ts](../src/input/movement.ts) | [movement](../tests/movement.test.ts) |
| Câmera, avatar, modelos | [world-renderer.ts](../src/rendering/world-renderer.ts), [avatar.ts](../src/rendering/avatar.ts), [environment.ts](../src/rendering/environment.ts) | validar no navegador |
| Regiões e parâmetros | [region.ts](../src/world/region.ts), [pinavia.json](../src/data/regions/pinavia.json), [prototype.json](../src/data/prototype.json) | [region](../tests/region.test.ts) |
| Editor de mapas | [mapa.ts](../tools/mapa.ts), [blueprint.ts](../tools/blueprint.ts) | [blueprint](../tests/blueprint.test.ts) |
| HUD | [hud.ts](../src/ui/hud.ts), [style.css](../src/style.css) | validar no navegador |

Os demais arquivos de notas inicialmente vazios são reservados para futura organização da documentação; não são fonte de requisitos enquanto não preenchidos.
