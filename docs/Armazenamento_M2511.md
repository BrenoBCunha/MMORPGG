# Armazenamento · Pinávia M2.5.11

29/12/2026. Tamanhos lógicos de arquivos em `local-assets`, em bytes. A variação de espaço livre do volume não foi medida.

| Fase | Arquivos | Bytes |
|---|---:|---:|
| Antes | 635 | 7.586.228.585 |
| Removidos | 6 | 92.649.454 |
| Depois | 629 | 7.493.579.131 |

Redução de 0,09265 GB (1,22%). SHA-256 idêntico nos 629 arquivos preservados. As duas passagens detectaram 464 ocorrências de dados incorporados. O índice rastreia nomes, empacotamento e conteúdo incorporado. Correspondências por nome podem incluir homônimos. A análise estática não demonstra, sozinha, ausência de dependência.

- **A** — 548 arquivos preservados, incluindo a cadeia de HTMLs com hashes fixados, entradas de catálogo, modelos originais e fontes de personagens. `environment/sources/` contém 30 arquivos com 1.836.653.469 bytes. Water 001/002, River Small Rocks, Ganges River Pebbles, Gravel 035, estruturas e demais recursos ficaram intactos. A variante `enviroment/sources/` não existia.
- **B** — removidos `m257/Timberstone.glb` (92.628.232 bytes) e cinco `graph.log` de m257, m258, m258r, m259 e m259r. A exportação opcional foi reconstruída em memória com SHA-256 `178bf7f513242c0a499e3c7570cee71eaa17883f81fb73f7fd4245d6058a5869`. `python tools/m257/build.py --verify-exchange` recalcula o hash. `--exchange` recria o GLB sem sobrescrever um existente. O cliente continua usando Timberstone pelo pacote compartilhado.
- **C** — 81 preservados. Onze ZIPs na raiz (3D Retro, três PSX, tree_pack e seis de materiais), dois GLBs e seis imagens de comparação em m251b, 58 logs e quatro marcadores históricos SOURCE_COMMIT. Revisar caso a caso.

Relatórios locais em `.pinavia.local/before/inventory.json`, `.pinavia.local/before/candidates.json` e `.pinavia.local/after/inventory.json`. Para nova leitura sem exclusão, executar `python tools/m2511/storage.py .pinavia.local/revisao` com Python 3.12 ou posterior. Preservar a proteção das duas grafias da biblioteca e não incluir relatórios privados no Git ou no Graphify.
