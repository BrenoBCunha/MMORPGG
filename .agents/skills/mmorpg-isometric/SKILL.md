---
name: mmorpg-isometric
description: "Ajustar câmera ortográfica isométrica, movimento por clique/WASD, raycasting, oclusão, colisões e seleção no MMORPG."
---

# Câmera e navegação
- Leia AGENTS.md, docs/INDEX.md e STATUS.md; localize a implementação pelo Graphify e confirme os arquivos relevantes (world-renderer, game-session, navigation, input).
- Preserve controles e contratos atuais. Simulação decide posição, rota e colisão; renderizador interpola snapshots. Converta coordenadas de ponteiro para NDC e plano/terreno de jogo; mantenha a seleção independente da câmera.
- Preserve enquadramento ortográfico e legibilidade do avatar. Ajuste projeção no resize; suavize câmera sem modificar velocidade da simulação. Defina oclusão de forma local e reversível, sem alterar colisões.
- Teste cantos, obstáculos, cliques em chão e objetos, WASD, zoom/resize quando pertinente e regressão de rotas no mapa padrão e campo alternativo. Use npm test e npm run build se editar código; valide em navegador quando disponível.
