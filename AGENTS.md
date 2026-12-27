# MMORPG — navegação econômica de contexto

- Comece por `docs/INDEX.md` e `docs/STATUS.md`. Consulte somente as seções pertinentes do GDD e Plano Técnico versionados em `docs/` (mais recentes que as cópias iniciais do projeto ChatGPT).
- Para localizar implementação e dependências, consulte o Graphify antes de buscas recursivas. Se houver terminal e acesso ao repositório mas o CLI não estiver instalado, use primeiro o localizador sem dependências `python tools/graphify/query.py "símbolo" --limit 20` ou instale a versão fixada `python -m pip install graphifyy==0.9.133` em ambiente isolado, se permitido. Com o CLI: `graphify query "símbolo ou conceito" --budget 900 --depth 2`. Consulte `graphify-out/GRAPH_REPORT.md` ou o índice de módulos se o CLI não estiver disponível. Não carregue todo o graph.json na conversa.
- O grafo é um índice derivado, não uma fonte de verdade: confira os arquivos apontados e os testes antes de alterar código. Se a busca for insuficiente ou o grafo estiver desatualizado, use busca textual focada.
- O GitHub Actions regenera o grafo após alterações na main (ver `docs/GRAPHIFY.md`). Em uma branch ainda não integrada, verifique se o grafo está atualizado em relação ao código; regenere localmente se necessário ou use buscas focadas. Antes de confiar no grafo, confira a execução da automação e `graphify-out/SOURCE_COMMIT` quando disponível. Atualize status/decisões/documentos pertinentes sem duplicação. Não exponha segredos, assets privados ou chaves ao indexador.
- Respeite GDD, Plano Técnico, escopo atual e instruções do autor. Não altere decisões artísticas, arquitetura ou custos sem aprovação. Não implemente multiplayer antes da etapa prevista. Valide mudanças de código com `npm test` e `npm run build`.

## Skills do projeto

- As skills ficam em `.agents/skills/<nome>/SKILL.md`. Use somente as relevantes para a tarefa; no Codex elas podem ser descobertas pelo checkout. No ChatGPT com apenas conector GitHub, leia explicitamente o SKILL.md pertinente. Consulte `docs/SKILLS.md` quando precisar escolher; não carregue todos os arquivos.
- Leia e aplique `mmorpg-token-economy` e `caveman` em toda sessão de desenvolvimento. Consulte `docs/SKILLS.md` e carregue todas as demais skills pertinentes à tarefa, sem carregar as irrelevantes. Use Caveman por padrão (lite para explicações didáticas, full para respostas curtas), preservando precisão, avisos, testes e detalhes solicitados. Use `caveman-compress` apenas em arquivo de prosa explicitamente indicado.

## RTK — protocolo obrigatório de desenvolvimento

- No início de cada sessão com terminal, verifique `rtk --version`, `rtk help` e `rtk gain` antes dos comandos de exploração. Se disponível, prefixe sistematicamente com `rtk` os comandos suportados (Git, leitura/busca e testes/build, conforme a ajuda da versão instalada). Comandos não suportados usam saída normal ou filtragem direcionada.
- Se RTK estiver ausente, informe a limitação e use consultas focadas e logs compactos; instale o binário oficial no ambiente da sessão somente se permitido e viável. Não altere hooks, proxies ou configurações globais sem autorização. A instalação local não disponibiliza RTK automaticamente em sessões remotas ou no conector GitHub.
- Preserve códigos de saída, erros e avisos relevantes; consulte a saída integral quando necessário para diagnóstico, segurança ou validação. Não sacrifique cobertura de testes para reduzir tokens.
- Ao concluir uma implementação, consulte `rtk gain` quando disponível e informe a economia estimada atribuída ao RTK (não ao consumo total de tokens do modelo), ou declare que não foi possível medir. Registre a indisponibilidade quando aplicável, sem inventar métricas.
