[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$Destination,
    [switch]$DryRun,
    [switch]$VerifyOnly,
    [string[]]$Extra = @()
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$target = [IO.Path]::GetFullPath($Destination)
$arguments = @('-B', (Join-Path $PSScriptRoot 'backup_project.py'), $target)
if ($DryRun) { $arguments += '--dry-run' }
if ($VerifyOnly) { $arguments += '--verify' }
foreach ($folder in $Extra) { $arguments += @('--extra',[IO.Path]::GetFullPath($folder)) }
Push-Location $root
try {
    $python312 = Join-Path $env:LOCALAPPDATA 'Programs/Python/Python312/python.exe'
    if (Test-Path $python312) {
        & $python312 @arguments
    } elseif (Get-Command py.exe -ErrorAction SilentlyContinue) {
        & py.exe -3.12 @arguments
    } else {
        & python.exe @arguments
    }
    if ($LASTEXITCODE) { throw "Backup failed ($LASTEXITCODE). Check migration logs." }
} finally {
    Pop-Location
}
