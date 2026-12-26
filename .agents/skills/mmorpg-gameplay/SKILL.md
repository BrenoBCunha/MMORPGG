---
name: mmorpg-gameplay
description: "Implementar sistemas e gameplay Three.js/TypeScript do MMORPG: loop, entidades, exploração, combate Tab Target, progressão, HUD, persistência e testes."
---

# Gameplay incremental
- Leia docs/INDEX.md, STATUS.md e somente as seções pertinentes dos documentos canônicos. Localize pelo Graphify. Respeite o marco atual; não antecipe combate/multiplayer nem recrie scaffold.
- Defina comportamento observável, regra, entrada, estado, saída e critério de aceite. Separe simulação e dados de renderização, HUD e controles; use comandos para intenções e snapshots para visualização. Use IDs estáveis e parâmetros de JSON. Preserve tick e contratos existentes.
- Faça mudanças pequenas, teste casos normais, limites e falhas. Para combate, quando autorizado, valide seleção, alcance, cooldown, morte, recompensa única e persistência conforme GDD; não use hitboxes visuais como autoridade. Para regiões, valide rotas e bloqueios.
- Execute npm test e npm run build quando alterar código; teste a experiência no navegador quando disponível. Atualize STATUS/Plano apenas se necessário; regenere grafo após alteração de código conforme AGENTS.md. Não publique sem autorização.
