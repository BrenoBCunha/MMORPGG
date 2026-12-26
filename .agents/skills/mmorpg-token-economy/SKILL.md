---
name: mmorpg-token-economy
description: "Economizar contexto no MMORPG usando Graphify, Obsidian/GitHub, RTK opcional, consultas focadas, logs compactos e medições de tokens."
---

# Economia de contexto
- Use AGENTS.md, docs/INDEX.md e docs/STATUS.md; consulte só seções necessárias. Priorize Graphify conforme docs/GRAPHIFY.md, com orçamento e profundidade limitados, ou o localizador Python; não abra graph.json inteiro. Confira atualidade, fontes e testes. Sem CLI use índice e buscas focadas; não invente resultados.
- Obsidian é o vault de docs versionados; cite a nota canônica, não replique conteúdo. Use rtk apenas quando o binário oficial estiver disponível e o comando for suportado: confira rtk --version, rtk gain e rtk help. Exemplo: rtk git status. Se ausente, use comandos normais e diffs/grep limitados. Não modifique shell/hooks globais, instale proxies ou envie dados a terceiros sem autorização.
- Mantenha saída de erros suficiente para diagnóstico e verifique código de saída; consulte saída integral em falhas, dúvidas ou auditorias. Nunca corte avisos de segurança, segredos não devem aparecer em logs.
- Registre a estimativa de rtk gain separada da economia real de tokens. Compare tarefas equivalentes, modelo, escopo, comandos, tokens de entrada/saída quando mensuráveis e qualidade dos testes. Não extrapole percentuais do fornecedor. Use caveman para respostas breves e caveman-compress somente para arquivo explicitamente solicitado.
