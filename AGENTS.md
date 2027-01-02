# MMORPG — navegação econômica de contexto

- Comece por `docs/INDEX.md` e `docs/STATUS.md`. Consulte somente as seções pertinentes do GDD e Plano Técnico versionados em `docs/` (mais recentes que as cópias iniciais do projeto ChatGPT).
- Para localizar implementação e dependências, consulte o Graphify antes de buscas recursivas. Se houver `.graphify-venv` local (Python 3.12 isolado), use `.\.graphify-venv\Scripts\graphify.exe query "símbolo ou conceito" --budget 900 --depth 2` (ou `graphify query ...` se estiver no PATH). Sem o CLI, use o localizador sem dependências `python tools/graphify/query.py "símbolo" --limit 20` ou consulte `graphify-out/GRAPH_REPORT.md`. Não carregue todo o `graph.json` na conversa.
- O grafo é um índice derivado, não uma fonte de verdade: confira os arquivos apontados e os testes antes de alterar código. Se a busca for insuficiente ou o grafo estiver desatualizado, use busca textual focada.
- O GitHub Actions regenera o grafo após alterações na main (ver `docs/GRAPHIFY.md`). Em uma branch ainda não integrada, verifique se o grafo está atualizado em relação ao código; regenere localmente se necessário ou use buscas focadas. Antes de confiar no grafo, confira a execução da automação e `graphify-out/SOURCE_COMMIT` quando disponível. Atualize status/decisões/documentos pertinentes sem duplicação. Não exponha segredos, assets privados ou chaves ao indexador.
- Respeite GDD, Plano Técnico, escopo atual e instruções do autor. Não altere decisões artísticas, arquitetura ou custos sem aprovação. Não implemente multiplayer antes da etapa prevista. Valide mudanças de código com `npm test` e `npm run build`.

## Skills do projeto

- As skills ficam em `.agents/skills/<nome>/SKILL.md`. Antigravity e Codex descobrem nativamente `AGENTS.md` e `.agents/skills/<nome>/SKILL.md` (com carregamento progressivo); não criar `GEMINI.md` nem duplicar skills. No ChatGPT com apenas conector GitHub, leia explicitamente o `SKILL.md` pertinente. Consulte `docs/SKILLS.md` quando precisar escolher; não carregue todos os arquivos.
- Leia e aplique `mmorpg-token-economy` e `caveman` em toda sessão de desenvolvimento. Consulte `docs/SKILLS.md` e carregue todas as demais skills pertinentes à tarefa, sem carregar as irrelevantes. Use Caveman por padrão (lite para explicações didáticas, full para respostas curtas), preservando precisão, avisos, testes e detalhes solicitados. Use `caveman-compress` apenas em arquivo de prosa explicitamente indicado.

## Política compartilhada de delegação e operação multiagente

### Níveis de delegação (C1–C5)

- **C1 — Gemini Helium Low**: tarefas mecânicas, leituras focadas, verificações simples, ajustes pontuais e buscas rápidas.
- **C2 — Gemini Neon Low**: edições pequenas e bem delimitadas, correções diretas, documentação objetiva e validações locais.
- **C3 — Gemini Neon Medium**: implementação padrão, integrações, diagnósticos moderados, refatorações contidas e testes.
- **C4 — Codex Astra Médio**: tarefas complexas de engenharia, mudanças transversais entre módulos, depuração difícil e revisão criteriosa.
- **C5 — Codex Astra Alto**: decisões arquiteturais críticas, problemas de alto risco, impasses persistentes ou investigações profundas.

### Contingência por baixa cota semanal do Codex

- **C4 alternativa**: pode ser delegada a **Gemini Neon High** ou **Extra**, mediante avaliação explícita de risco. **Claude Sonnet** e **Claude Opus Thinking** podem ser usados como alternativas de implementação e revisão.
- **Decomposição**: priorize subdividir em subtarefas **C1–C3** quando tecnicamente viável, preservando validação integrada. **Não reduza a classificação de risco apenas por subdividir uma tarefa.**
- **Limiares da cota semanal do Codex**:
  - **Abaixo de 50%**: priorize Antigravity para **C4** de risco controlado.
  - **Abaixo de 25%**: reserve Codex para revisões críticas.
  - **Abaixo de 10%**: adie alterações críticas até renovação da cota.
- **C5**: preserve **C5** no **Codex Astra Alto** por padrão.
- **Requisitos em contingência**: exija testes, documentação atualizada, revisão de regressões e escalonamento em caso de falhas.

### Escalonamento de tarefas complexas

- Mantenha a execução no menor nível adequado ao escopo. Escale para o nível seguinte (ou recomende explicitamente o handoff ao usuário entre Antigravity e Codex) quando houver acoplamento imprevisto entre subsistemas, falhas persistentes após diagnóstico inicial, ambiguidade técnica relevante ou risco de regressão em sistemas centrais.
- Nunca altere arquitetura, direção artística, dependências ou escopo para contornar um bloqueio; registre o impedimento e escale.

### Continuidade entre agentes e documentação

- A fonte de verdade compartilhada entre Antigravity, Codex, ChatGPT Web e Obsidian é o repositório Git (`AGENTS.md`, `docs/INDEX.md`, `docs/STATUS.md` e demais notas em `docs/`).
- Ao encerrar uma tarefa ou transferir contexto entre agentes, reporte de forma objetiva: o que mudou, arquivos tocados, comandos de validação executados (com resultado), limitações/incompatibilidades encontradas e pendências abertas.
- Atualize apenas a documentação canônica pertinente em `docs/`, preservando `docs/` como vault Obsidian (`[[wikilinks]]` e `docs/.obsidian/`) sem duplicar conteúdo.
- Antes de configurar ou alterar integrações, ferramentas, APIs ou fluxos de trabalho (Antigravity, Three.js, Vite, TypeScript, RTK, Graphify), consulte a documentação oficial atualizada e confirme compatibilidade com as versões travadas do projeto.

### Padrão de comunicação e fechamento de entregas (Codex e Antigravity)

- Responder em português brasileiro, de forma técnica, direta e concisa, aplicando Caveman por padrão.
- Evitar logs extensos, explicações redundantes, repetição de informações e afirmações não comprovadas.
- Ao concluir uma implementação, utilizar exatamente esta estrutura:

```markdown
## [Etapa] — [Estado da implementação]

### Entregas
- Funcionalidades implementadas.

### Validação
- Testes automatizados e resultados.
- Build e TypeScript.
- Testes visuais ou operacionais efetivamente realizados.

### Limitações
- Problemas encontrados e pendências reais.

### Publicação
- Link para teste, quando aplicável.
- Commit.
- Graphify.
- Economia RTK, quando mensurável.

### Próxima etapa
- Aguardando homologação ou instrução do autor.
```

### Prevenção de conflitos Git, sandbox e permissões

- Verifique `rtk git status` (ou `git status -sb`) antes de editar e antes de encerrar. Preserve alterações pré-existentes, arquivos não rastreados e backups restaurados; nunca descarte, reverta ou sobrescreva trabalho de outro agente ou do autor sem autorização explícita.
- Não misture escopos paralelos na mesma árvore de trabalho; isole tarefas independentes e evite edições concorrentes nos mesmos arquivos.
- Respeite o sandbox de terminal e as políticas de permissão do ambiente sem desabilitar proteções. Execute comandos no sandbox primeiro.
- Limitações conhecidas no Windows/AppContainer: usar `npm.cmd` no PowerShell quando `ExecutionPolicy` estiver `Undefined`/`Restricted` (sem alterar a política global); `npm.cmd test`, `tsc --noEmit`, `rtk` e `.graphify-venv` funcionam no sandbox, enquanto `vite build` falha em `realpathSync.native` (`EPERM`) e requer execução pontual fora do sandbox; métricas de `rtk gain` não persistem entre sessões isoladas do AppContainer; `python` 3.15 pode emitir aviso inofensivo de `real location` no stderr dentro do sandbox.
- Solicite autorização explícita antes de instalar pacotes/ferramentas, alterar configurações globais do sistema/shell (como `ExecutionPolicy`, hooks ou proxies), modificar versões de dependências ou executar `git push`/publicação.

## RTK — protocolo obrigatório de desenvolvimento

- No início de cada sessão com terminal, verifique `rtk --version`, `rtk help` e `rtk gain` antes dos comandos de exploração. Se disponível, prefixe sistematicamente com `rtk` os comandos suportados (Git, leitura/busca e testes/build, conforme a ajuda da versão instalada). Comandos não suportados usam saída normal ou filtragem direcionada.
- Se RTK estiver ausente, informe a limitação e use consultas focadas e logs compactos; instale o binário oficial no ambiente da sessão somente se permitido e viável. Não altere hooks, proxies ou configurações globais sem autorização. A instalação local não disponibiliza RTK automaticamente em sessões remotas ou no conector GitHub.
- Preserve códigos de saída, erros e avisos relevantes; consulte a saída integral quando necessário para diagnóstico, segurança ou validação. Não sacrifique cobertura de testes para reduzir tokens.
- Ao concluir uma implementação, consulte `rtk gain` quando disponível e informe a economia estimada atribuída ao RTK (não ao consumo total de tokens do modelo), ou declare que não foi possível medir. Registre a indisponibilidade quando aplicável, sem inventar métricas.
