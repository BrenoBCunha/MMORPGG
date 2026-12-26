# MMORPG — navegação econômica de contexto

- Comece por `docs/INDEX.md` e `docs/STATUS.md`. Consulte somente as seções pertinentes do GDD e Plano Técnico versionados em `docs/` (mais recentes que as cópias iniciais do projeto ChatGPT).
- Para localizar implementação e dependências, se o CLI estiver disponível, consulte o Graphify antes de buscas recursivas: `graphify query "símbolo ou conceito" --budget 900 --depth 2`. Consulte `graphify-out/GRAPH_REPORT.md` ou o índice de módulos se o CLI não estiver disponível. Não carregue todo o graph.json na conversa.
- O grafo é um índice derivado, não uma fonte de verdade: confira os arquivos apontados e os testes antes de alterar código. Se a busca for insuficiente ou o grafo estiver desatualizado, use busca textual focada.
- Após alterações de código, regenere o grafo no mesmo PR (ver `docs/GRAPHIFY.md`); atualize status/decisões/documentos pertinentes sem duplicação. Não exponha segredos, assets privados ou chaves ao indexador.
- Respeite GDD, Plano Técnico, escopo atual e instruções do autor. Não altere decisões artísticas, arquitetura ou custos sem aprovação. Não implemente multiplayer antes da etapa prevista. Valide mudanças de código com `npm test` e `npm run build`.
