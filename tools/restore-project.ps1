[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Backup,
    [Parameter(Mandatory=$true)][string]$Project,
    [switch]$HistoryOnly
)
$ErrorActionPreference='Stop'
$base=(Resolve-Path -LiteralPath $Backup).Path
$target=[IO.Path]::GetFullPath($Project)
if (Test-Path -LiteralPath $target) {throw 'Choose a new project folder'}
$inc=Join-Path $base incremental
$stamp=(Get-Content (Join-Path $inc latest.txt) -Raw).Trim()
if ($stamp -notmatch '^\d{8}-\d{6}-\d{6}$') {throw 'Invalid snapshot ID'}
$run=Join-Path $inc $stamp
$index=Join-Path $run inventory.json
if ((Get-FileHash $index).Hash -ne (Get-Content (Join-Path $run inventory.sha256) -Raw).Trim()) {
    throw 'Inventory digest mismatch'
}
$record=Get-Content (Join-Path $run restore.json) -Raw -Encoding UTF8|ConvertFrom-Json
$rows=Get-Content $index -Encoding UTF8 -Raw|ConvertFrom-Json
$bundle=Join-Path $inc history.bundle
$history=$rows|Where-Object {$_[1] -eq 'incremental\history.bundle'}
if (!$history -or (Get-FileHash $bundle).Hash -ne $history[3]) {throw 'Invalid history bundle'}
function Invoke-ProjectGit {
    & git.exe -C $target @args
    if ($LASTEXITCODE) {throw "Git error $LASTEXITCODE"}
}
$null=New-Item -ItemType Directory -Path $target
Invoke-ProjectGit init --object-format=sha256 -b main
Invoke-ProjectGit fetch $bundle '+refs/heads/*:refs/remotes/backup/*' '+refs/tags/*:refs/tags/*'
Invoke-ProjectGit switch -C main $record.head
Invoke-ProjectGit fsck --full
Invoke-ProjectGit remote add origin https://github.com/BrenoBCunha/MMORPGG.git
if (!$HistoryOnly) {
    $staged=Join-Path $inc 'index.patch'
    if ((Test-Path $staged) -and (Get-Item $staged).Length) {
        $patch=$rows|Where-Object {$_[1] -eq 'incremental\index.patch'}
        if (!$patch -or (Get-FileHash $staged).Hash -ne $patch[3]) {throw 'Invalid staged patch'}
        Invoke-ProjectGit apply --cached $staged
    }
    $prefix=$record.project+'\'
    $count=0
    foreach ($row in $rows) {
        $relative=$row[1]
        if (!$relative.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) {continue}
        $src=[IO.Path]::GetFullPath((Join-Path $base $relative))
        $dst=[IO.Path]::GetFullPath((Join-Path $target $relative.Substring($prefix.Length)))
        if (!$src.StartsWith($base+'\') -or !$dst.StartsWith($target+'\') -or $dst.StartsWith("$target\.git\")) {
            throw 'Path outside working tree'
        }
        if (!(Test-Path -LiteralPath $dst) -or (Get-FileHash -LiteralPath $dst).Hash -ne $row[3]) {
            if ((Get-FileHash -LiteralPath $src).Hash -ne $row[3]) {throw "Invalid source $relative"}
            $null=[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($dst))
            [IO.File]::Copy($src,$dst,$true)
            if ((Get-FileHash -LiteralPath $dst).Hash -ne $row[3]) {throw "Invalid copy $relative"}
        }
        $count++
    }
    Write-Host "$count project files verified"
}
Invoke-ProjectGit status --short --branch
