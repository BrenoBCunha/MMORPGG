# Graphify + Obsidian

O diretório `docs/` já é um vault Obsidian; abra-o como vault no computador e use [[INDEX]]. Git sincroniza o Markdown, sem duplicar a documentação. O Graphify complementa o Obsidian com navegação por símbolos e dependências do código.

## Configuração reproduzível (PowerShell, raiz do repositório)

```powershell
py -m pip install graphifyy==0.9.133
$env:GRAPHIFY_BACKEND = "none"
graphify extract . --code-only --force
graphify cluster-only . --no-label --no-viz
graphify query "GameSession NavigationMap" --budget 900 --depth 2
```

Opcional no Codex local: `graphify install --project --platform codex` e reiniciar a sessão; a skill é chamada como `$graphify`. A integração por CLI funciona sem a skill. Em cada mudança de código, repita extração e clusterização em modo local, e versione apenas `graphify-out/graph.json` e `graphify-out/GRAPH_REPORT.md` junto com a mudança. Não indexar dependências, modelos, arquivos privados ou plugins do Obsidian. Não ativar extração semântica de documentos por API sem autorização.

## Uso por agentes

1. Ler [[INDEX]] e [[STATUS]]; consultar as seções específicas do GDD/Plano Técnico.
2. Consultar o grafo com orçamento limitado; verificar os arquivos e testes apontados. Se a consulta falhar, usar busca textual focada.
3. Atualizar o índice quando necessário. Não ler o JSON integral no contexto do modelo.

O primeiro grafo corresponde ao código do commit `d373fd1bb208b936aba1c93fd071ef08b907ccad8f09fa0f60237a9e4fa6ec4b`. Gerado com Graphify 0.9.133, sem LLM, com 162 nós e 303 relações; uma consulta de navegação foi testada. O grafo pode omitir símbolos ou inferir ligações incorretas. A economia de tokens depende da tarefa e ainda não foi comparada em sessões equivalentes. Não substitui a leitura dos arquivos afetados. Esta configuração não dá ao ChatGPT acesso direto ao Obsidian local: alterações locais precisam chegar ao Git.

Fontes: [Graphify](https://github.com/Graphify-Labs/graphify), [Obsidian](https://obsidian.md/).
