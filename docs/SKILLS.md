# Skills do MMORPG

Skills de projeto em `.agents/skills/<nome>/SKILL.md`; fonte de verdade é o Git. Selecione só o que for necessário, junto ao [[INDEX]] e [[STATUS]]. Não são código do jogo nem dependências npm.

| Skill | Uso | Origem |
| --- | --- | --- |
| mmorpg-gameplay | Sistemas Three.js, simulação e testes | Própria |
| mmorpg-isometric | Câmera, controles e navegação | Própria |
| mmorpg-retro-art | Direção artística low poly e texturas pixeladas | Própria |
| mmorpg-asset-pipeline | Blender, GLB, UV, rig e animações | Própria |
| mmorpg-performance | Medidas e otimização do navegador | Própria |
| mmorpg-token-economy | Graphify, Obsidian, RTK, contexto | Própria |
| threejs-debug-profiler | Debug e profiling | [Three.js Game Skills](https://github.com/uustudy/game-threejs-game-skills/tree/main/skills/threejs-debug-profiler), MIT, adaptada |
| design-game-encounters | Encontros e validação (Tab Target quando no escopo) | [MengTo Skills](https://github.com/MengTo/Skills/tree/main/agent-skills/game-development/design-game-encounters), MIT, adaptada |
| caveman | Respostas concisas | [caveman-codex](https://github.com/Radzievskyi/caveman-codex/tree/main/caveman), MIT, adaptada |
| caveman-compress | Compressão de prosa solicitada, classificação e validação | [caveman-codex](https://github.com/Radzievskyi/caveman-codex/tree/main/caveman-compress), MIT, adaptada |

As skills de terceiros mantêm suas licenças junto aos arquivos. Foram selecionadas as partes úteis e acrescentadas regras de compatibilidade; não foram instalados pacotes inteiros, scaffold, hooks, proxies ou runtimes. O validador de caveman-compress foi ajustado para encerrar com status de falha quando houver erros ou avisos; revisão semântica segue obrigatória.

## Utilização

- Antigravity: descobre nativamente `AGENTS.md` e as 10 skills em `.agents/skills/<nome>/SKILL.md` com carregamento progressivo, preservando compatibilidade com Codex. Regras de delegação (C1–C5), continuidade multiagente, Git e sandbox ficam centralizadas em `AGENTS.md`.
- Codex com checkout: selecione a skill pelo nome (por exemplo `$mmorpg-isometric`) ou deixe a descoberta contextual selecionar. Consulte o SKILL.md diretamente caso o ambiente não a descubra.
- ChatGPT Web com GitHub: consulte AGENTS.md e leia a skill pertinente pelo caminho acima. Isso não instala skills pessoais na conta nem garante descoberta automática em qualquer sessão.
- RTK: ferramenta externa opcional, não instalada neste projeto. Use a skill de economia de contexto com RTK se disponível. No Windows, o projeto oficial indica `winget install rtk-ai.rtk`; verifique disponibilidade e versão, e use `rtk gain`. Não habilite hooks/proxy por padrão.
- Caveman: solicite "caveman lite", "caveman full" ou "normal mode". Preserve explicações didáticas quando pedidas.
- Graphify: siga [[GRAPHIFY]]. Obsidian continua usando o vault docs/; não duplique o conteúdo.

Nenhuma alteração nas regras, assets ou roadmap do jogo. Economia real de tokens deve ser medida em tarefas equivalentes.
