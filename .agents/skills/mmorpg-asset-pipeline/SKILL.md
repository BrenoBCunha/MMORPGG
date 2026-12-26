---
name: mmorpg-asset-pipeline
description: "Preparar e validar assets 3D do MMORPG em Blender, GLB/glTF, malha, UV, texturas, rig, retargeting Quaternius e animações."
---

# Pipeline de recursos
- Consulte GDD, Plano Técnico e docs/Creditos.md. Identifique asset, categoria, licença e finalidade. Não publique recursos privados ou sem licença confirmada.
- Verifique escala métrica, frente/eixos, origem/pivô, transforms, simetria quando aplicável, normais, topologia, triângulos reais e UV. Confirme medidas de acordo com a ficha aprovada; não fixe orçamentos experimentais como requisitos.
- Valide dimensões das imagens externas e embutidas conforme GDD, pixel filtering, materiais e número de primitives. GLB deve manter rig e clipes necessários; confirme pose-base, hierarquia, pesos, nomes, transições, escala e ausência de root motion horizontal quando a simulação move o avatar.
- Importe em Three.js, teste em cena alvo com colisor separado, reaproveitamento de URL e fallback; preserve alternativas existentes. Registre origem/licença, tamanho, triângulos, texturas, clipes, versão e defeitos. Não declare validação em Blender ou no navegador se não executada.
