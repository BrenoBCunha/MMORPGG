# Migração privada para Windows

Use [[STATUS]] para retomar a etapa. Em 02/01/2027 a [[M2.7.3e-R3.1c]] aguarda homologação. A implantação de rochas da R3 foi aprovada. A próxima atividade é testar a biblioteca R3.1c.

## Atualizar antes de partir

Salve o trabalho de todas as abas. No World Forge, **Salvar** baixa o JSON com referências. Use **Mapa portátil** para incorporar os modelos redistribuíveis. Em Objetos ou Rochas, abra **Gerenciar modelos → Exportar biblioteca**. A exportação inclui apenas itens com redistribuição autorizada. Guarde os downloads em uma pasta privada. Salve os mapas abertos em cada computador, perfil e origem. Feche o Firefox para estabilizar o banco e finalize gravações do Blender e do Obsidian.

Execute na raiz do checkout. Use um volume privado com espaço para as alterações e as versões anteriores. Confira o destino, a unidade e as fontes em [backup_project.py](../tools/backup_project.py). Use `-Extra` apenas para pastas de recursos revisadas. A seleção cobre o checkout, a junção local-assets, originais externos da migração anterior, JSONs de mapas e bibliotecas nas pastas pessoais usuais, complementos e configurações selecionadas. Revise as fontes adicionais quanto a dados privados de outros projetos.

```powershell
$B = 'D:\Backup-MMORPGG-20261231'
git status -sb
.\tools\backup-project.ps1 -Destination $B -DryRun
.\tools\backup-project.ps1 -Destination $B
.\tools\backup-project.ps1 -Destination $B -VerifyOnly
```

O incremental usa Python 3.12+, Git SHA-256, biblioteca padrão e o esquema C/D de 31/12. Cada alteração recebe uma cópia temporária conferida antes da substituição. Versões anteriores ficam em `incremental\<data>\previous`. A execução grava operações, contagem, volume e inventário SHA-256. Consulte `incremental-errors.log` em caso de falha e repita após correção. `latest.txt` identifica a última execução concluída. Mantenha o disco e o projeto estáveis durante a operação. Depois de uma interrupção, complete uma nova execução antes de restaurar.

A cópia inclui branches e tags em `incremental\history.bundle` e arquivos locais no espelho. O histórico Git ativo, arquivos rastreados e fontes privadas devem ser tratados como confidenciais. A seleção ignora perfis autenticados, arquivos de segredos conhecidos, ambientes virtuais, node_modules, builds e caches descartáveis. Confira o inventário e revise pastas extras. Configurações pessoais usam listas de campos permitidos. O cache `.prepare-cache.json` acompanha os inventários R3.1c. Recalcule entradas cujas fontes ou caminhos tenham mudado. Graphify usa o índice versionado e ambiente Python isolado.

## Transferência e restauração

1. Transfira a árvore completa do **mesmo backup** em mídia privada protegida, preservando C, D, incremental, comprovantes e o histórico de 31/12. Local-assets e o backup residem no mesmo disco nesta máquina. Leve a cópia a outra unidade física. No computador novo, instale Git for Windows com SHA-256 e Python 3.12 pelo site oficial ou WinGet. Ajuste a letra da unidade em `$B`. Confirme a procedência da mídia e os hashes dos scripts.
2. Abra PowerShell em uma pasta de trabalho. Escolha um destino novo. O procedimento abaixo usa o espelho atual, restaura o Git pelo bundle e sobrepõe somente os itens inventariados no clone novo. Evite usar a pasta restauracao de 31/12 como checkout atual.

```powershell
$B = 'D:\Backup-MMORPGG-20261231'
$P = Join-Path $HOME 'Documents\GitHub\MMORPGG'
$inc = Join-Path $B 'incremental'
$run = Join-Path $inc (Get-Content "$inc\latest.txt" -Raw).Trim()
$meta = Get-Content "$run\restore.json" -Encoding UTF8 -Raw | ConvertFrom-Json
$src = Join-Path $B $meta.project
& "$src\tools\restore-project.ps1" -Backup $B -Project $P
Set-Location $P
.\tools\backup-project.ps1 -Destination $B -VerifyOnly
git status -sb
git diff --stat
git branch -a
```

O script recupera o histórico local em `backup/*`, coloca main no commit salvo e confere os arquivos do projeto por SHA-256. O estado visível da árvore inclui edições e arquivos locais. O arquivo index.patch conserva as alterações preparadas para commit. Revise `incremental\absent.json` para eventuais remoções locais. Confira também os arquivos em Downloads do espelho antes de abrir um mapa de trabalho. Os recursos de local-assets ficam em pasta regular no destino. Para recursos externos consulte as duas primeiras colunas de `inventory.json` e copie somente os caminhos necessários para diretórios novos. Pesquise mapas JSON, fontes de arte, licenças e referências com o comando abaixo.

```powershell
$files = Get-Content "$run\inventory.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$files | Where-Object { $_[1] -notlike "$($meta.project)\*" } | ForEach-Object { $_[1] }
```

## Preparar a máquina

```powershell
.\tools\setup-environment.ps1 -Diagnostic
.\tools\setup-environment.ps1 -Install
.\tools\setup-environment.ps1 -Diagnostic
```

A segunda linha autoriza instalação de componentes ausentes. O diagnóstico é o padrão. Execute em PowerShell permitido pelas regras da máquina. Se a execução de arquivos PS1 estiver restrita, revise o conteúdo e execute o corpo no terminal a partir da raiz, definindo a raiz do projeto em `$root = $PWD.Path`. O log sai em TEMP. Para restaurar quando a política exigir revisão manual, carregue a função abaixo, defina `$src` conforme a seção anterior e substitua `$PWD` por `$src` na linha de leitura. Execute `Invoke-MigrationTool restore-project @{Backup=$B; Project=$P}` com o destino novo. Em máquinas com a execução de PS1 bloqueada, use os comandos abaixo depois de revisar o código, no diretório raiz do checkout. Eles mantêm a política do sistema.

```powershell
function Invoke-MigrationTool([string]$File, [hashtable]$Options) {
    $script = Get-Content -LiteralPath (Join-Path $PWD "tools\$File.ps1") -Encoding UTF8 -Raw
    $block = [scriptblock]::Create($script.Replace('$PSScriptRoot','(Join-Path $PWD tools)'))
    & $block @Options
}
Invoke-MigrationTool setup-environment @{Diagnostic=$true}
Invoke-MigrationTool backup-project @{Destination=$B; DryRun=$true}
```

Reabra o terminal após instalações que alteram a descoberta de programas. O instalador consulta WinGet, npm e pip. Em caso de termos ou permissões pendentes conclua pela fonte oficial. Revise instalações parciais, versões divergentes e componentes opcionais no log.

Referência local de desenvolvimento com Node 24 LTS, Python 3.12.10, Pillow 13.0.0, NumPy 2.6.0, Blender 5.3.1 e RTK 1.4.0. O preparador R3.1c usa biblioteca padrão. Blender fornece bpy e mathutils. Recrie o ambiente de [[GRAPHIFY]] com Python 3.12 e graphifyy 0.9.133. Para uma árvore limpa sem dependências, o instalador usa npm ci. Em caso de instalação incompleta, confira o diretório antes de executar manualmente `npm.cmd ci`.

- Instale o Antigravity pela distribuição oficial se indicado. Abra a pasta do repositório no Codex e Antigravity. Revise AGENTS.md e as dez skills em .agents/skills. Reaplique manualmente os campos de `incremental\codex-safe.toml`, `antigravity-safe.json` e `antigravity-blender.json` quando presentes. Reconstrua caminhos no workspace de recuperação e refaça os logins no destino. Autorize a nova pasta localmente.
- Para Blender MCP, revise o complemento blender_mcp.py do espelho AppData, instale pelo Blender e habilite o servidor local. Ajuste os dois clientes para o executável mcp-for-blender.exe na pasta do ambiente isolado, host 127.0.0.1 e porta 9876. Teste a conexão local. O diagnóstico verifica arquivos e a instalação do servidor.
- Abra docs como vault no Obsidian. Confirme o plugin Obsidian Git e a identidade do Git antes de habilitar sincronização. Refaça autenticação do GitHub com `gh auth login`.

## Recuperar World Forge

Em um perfil novo, inicie o editor na origem escolhida. Abra o diálogo de modelos em Objetos ou Rochas. Use **Importar biblioteca** para pacotes autorizados e **Abrir → Arquivo** para os mapas. Importe materiais individualmente em **Gerenciar materiais** ou abra o mapa que os incorpora. Para modelos Animpic, utilize os GLBs e inventários privados em `local-assets\r31c\animpic-private` e `local-assets\r31\private`. Preserve os mesmos bytes, categoria, metadados e fator de escala para resolver IDs em JSONs de referências. A distribuição pública permanece pendente, conforme [[Creditos]].

Para a recuperação privada integral, use o snapshot lógico do Firefox de `incremental\WorldForge\<perfil>\<origem>`. A extração lê as bibliotecas do editor e confere os hashes dos blocos e GLBs. O método cobre os bancos Firefox reconhecidos de Pages, localhost e 127.0.0.1. Se o formato do Firefox mudar, confira a execução e use a exportação do editor. Outros navegadores e origens precisam de exportação pelo editor no perfil de origem.

Em perfil limpo, inicie o editor, abra as ferramentas do desenvolvedor e execute no console o código revisado de [restore-forge.js](../tools/restore-forge.js). Escolha o arquivo `world-forge-models.json` da origem correspondente (que desde [[M2.7.3e-R3.1e]] preserva também os nomes e associações de bibliotecas personalizadas em `libraries`). Recarregue. Faça o mesmo com `world-forge-materials.json` se presente. Para recuperar a coleção anterior use `WorldForge-Pages.json` de 31/12 no perfil vazio. Confira as miniaturas, licenças, escalas, subcategorias de bibliotecas e superfícies. Esse procedimento só admite a chave current ausente. Se necessário use outro perfil limpo e repita. A biblioteca privada fica restrita ao uso local nesse perfil. Feche o editor e guarde as cópias em mídia privada. Consulte [[M2.7.3e-R3.1]], [[M2.7.3e-R3.1e]] e [[M2.7.2-R2.2]].

## Retomar o desenvolvimento

```powershell
git fetch origin
git status -sb
git log --oneline --left-right HEAD...origin/main
git switch -c retomada-local
git status --short
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Revise os arquivos locais e guarde as alterações em uma branch privada com commits seletivos. Avance main com `git merge --ff-only origin/main` somente depois de voltar a main com a árvore limpa e de conferir a divergência. Confirme os caminhos do pipeline com `py -3.12 tools/forge_prepare.py --help`. Abra o jogo em http://127.0.0.1:5173/ e o editor em http://127.0.0.1:5173/forge.html. Confira o mapa Biblioteca em Abrir e Testar mapa. A homologação do autor ocorre pelo GitHub Pages. Retome pelo [[STATUS]].
