# Graphify + Obsidian

O diretório `docs/` já é um vault Obsidian; abra-o como vault no computador e use [[INDEX]]. Git sincroniza o Markdown, sem duplicar a documentação. O Graphify complementa o Obsidian com navegação por símbolos e dependências do código.

## Configuração reproduzível (PowerShell, raiz do repositório)

Para preservar o Python padrão do sistema (ex.: 3.15+) e manter compatibilidade com o workflow (Python 3.12), use o ambiente virtual isolado `.graphify-venv/` (já listado no `.gitignore`):

```powershell
# Criar venv isolado com Python 3.12 (caso não exista)
& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv .graphify-venv
.\.graphify-venv\Scripts\python.exe -m pip install graphifyy==0.9.133
$env:GRAPHIFY_BACKEND = "none"
.\.graphify-venv\Scripts\graphify.exe extract . --code-only --force
.\.graphify-venv\Scripts\graphify.exe cluster-only . --no-label --no-viz
.\.graphify-venv\Scripts\graphify.exe query "GameSession NavigationMap" --budget 900 --depth 2
```

Opcional no Codex local: `graphify install --project --platform codex` e reiniciar a sessão; a skill é chamada como `$graphify`. A integração por CLI funciona sem a skill. A atualização da main é automática pelo GitHub Actions. A extração local é útil para branches ainda não integradas. Não indexar dependências, modelos, arquivos privados ou plugins do Obsidian. Não ativar extração semântica de documentos por API sem autorização.

## Uso por agentes

1. Ler [[INDEX]] e [[STATUS]]; consultar as seções específicas do GDD/Plano Técnico.
2. Consultar o grafo com orçamento limitado; verificar os arquivos e testes apontados. Se a consulta falhar, usar busca textual focada.
3. Aguardar a atualização automática da main ou regenerar localmente se necessário. Não ler o JSON integral no contexto do modelo.

## Atualização automática

O workflow [Atualizar grafo Graphify](../.github/workflows/graphify.yml) roda após push/merge de código na `main` ou por execução manual na aba Actions. Usa Python 3.12, Graphify 0.9.133 e `GRAPHIFY_BACKEND=none`, sem extração por LLM ou chave de API. Versiona somente o grafo, relatório e `SOURCE_COMMIT` quando necessário. O bot não força push nem publica o jogo. A atualização não é instantânea: verifique o resultado na aba Actions; a escrita depende de Actions habilitado e permissão de push na main. O marcador identifica o commit usado para gerar os artefatos (não o commit do bot).

## Sessões sem Graphify instalado

Não há garantia de instalação permanente no ChatGPT Web. O grafo fica disponível no GitHub e, quando houver Python e acesso aos arquivos locais, o localizador abaixo funciona sem instalar dependências. Ele é uma busca simples por símbolos/arquivos e vizinhos, não substitui toda a CLI do Graphify.

```bash
python tools/graphify/query.py "GameSession NavigationMap" --limit 20
```

Para a CLI completa, instale a versão fixada temporariamente no ambiente da sessão, se permitido. Sem terminal ou acesso aos arquivos, utilize `docs/INDEX.md` e `graphify-out/GRAPH_REPORT.md` pelo conector GitHub e confirme os arquivos relevantes.

O primeiro grafo corresponde ao código do commit `d373fd1bb208b936aba1c93fd071ef08b907ccad8f09fa0f60237a9e4fa6ec4b`. Gerado com Graphify 0.9.133, sem LLM, com 162 nós e 303 relações; uma consulta de navegação foi testada. O grafo pode omitir símbolos ou inferir ligações incorretas. A economia de tokens depende da tarefa e ainda não foi comparada em sessões equivalentes. Não substitui a leitura dos arquivos afetados. Esta configuração não dá ao ChatGPT acesso direto ao Obsidian local: alterações locais precisam chegar ao Git.

Fontes: [Graphify](https://github.com/Graphify-Labs/graphify), [Obsidian](https://obsidian.md/).
