---
name: mmorpg-performance
description: "Investigar FPS, frame time, draw calls, VRAM/memória, carregamento, renderização Three.js e orçamento de assets no MMORPG."
---

# Performance
- Consulte o plano técnico e trêsjs-debug-profiler (skill threejs-debug-profiler) quando a causa não for óbvia. Fixe rota, hardware, navegador, resolução/DPR, densidade de entidades, build e câmera. Compare cenário idêntico antes/depois.
- Meça FPS, P95 de frame time ou 1% low, renderer.info (calls/triangles/geometries/textures), heap quando disponível e bytes de assets. Separe CPU, GPU, rede e memória; metas do GDD/Plano não são medições.
- Priorize compartilhamento de geometria/material/textura e cache de URL; avalie instancing de objetos repetidos, culling, LOD, sombras/DPR e descarte de recursos após medir. Evite alocação por frame e acoplamento de simulação à renderização.
- Reavalie a legibilidade isométrica, navegação, colisão, avatar e carregamento. Relate baseline, mudança, resultado e limitações; se não houver navegador/hardware adequado, diga que a medição está pendente.
