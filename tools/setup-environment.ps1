# Windows PowerShell 5.1+. Diagnostic by default. Changes require -Install.
[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$Diagnostic,
    [string]$Log = (Join-Path $env:TEMP ("MMORPGG-setup-"+(Get-Date -Format yyyyMMdd-HHmmss)+".log"))
)
$ErrorActionPreference = 'Stop'
if ($Install -and $Diagnostic) {throw 'Choose either -Install or -Diagnostic'}
$root = Split-Path $PSScriptRoot -Parent
$script:issues = 0
function Report-Component($name,$value,[bool]$ok=$true) {
    if (!$ok) { $script:issues++ }
    $status = if ($ok) {'OK'} else {'REVIEW'}
    $line = "[$status] $name $value"
    Add-Content -LiteralPath $Log -Value $line -Encoding UTF8
    Write-Host $line
}
function Find-Program($file,$locations) {
    $command = try { Get-Command $file -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 } catch { $null }
    if ($command) {return $command.Source}
    foreach ($location in $locations) {
        $match = Get-Item -Path $location -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1
        if ($match) {return $match.FullName}
    }
}
function Invoke-SetupStep($exe,$params,$label) {
    try {
        & $exe @params 2>&1 | Out-Null
        if ($LASTEXITCODE) {throw "exit $LASTEXITCODE"}
        Report-Component $label 'completed'
        return $true
    } catch {
        Report-Component $label 'failed. Check access, connectivity and version.' $false
        return $false
    }
}
function Check-Program($file,$package,$pattern,$paths,$manual) {
    $exe = Find-Program $file $paths
    if (!$exe -and $Install -and $package -and (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        $null=Invoke-SetupStep winget.exe @('install','--exact','--id',$package,'--source','winget','--no-upgrade','--disable-interactivity') $package
        $exe=Find-Program $file $paths
    }
    if (!$exe) {
        Report-Component $file "missing. $manual" $false
        return
    }
    $version=(Get-Item -LiteralPath $exe).VersionInfo.ProductVersion
    if ($file -eq '7z.exe') {
        $version=(& $exe i | Where-Object {$_ -match '7-Zip'} | Select-Object -First 1)
    } elseif ($file -notin 'Antigravity.exe','Obsidian.exe','vc_redist.x64.exe') {
        try {
            $lines=& $exe --version 2>$null
            $version=($lines|Select-Object -First 1)
            if ($LASTEXITCODE) {$version=''}
        } catch {$version=''}
    }
    $ok=!!$version -and $version -match $pattern
    if (!$ok) { $version="$version / $manual" }
    Report-Component $file "$version [$exe]" $ok
    return $exe
}
function Check-PythonPackage($exe,$package,$expected) {
    $found=& $exe -c "import importlib.metadata as m; print(m.version('$package') if any(d.name.lower().replace('_','-')=='$package' for d in m.distributions()) else '')"
    if (!$found -and $Install -and $LASTEXITCODE -eq 0) {
        $null=Invoke-SetupStep $exe @('-m','pip','install',"$package==$expected") $package
        $found=& $exe -c "import importlib.metadata as m; print(m.version('$package'))"
    }
    Report-Component $package "$found (reference $expected)" (!!$found)
}
Push-Location $root
try {
    $apps=Join-Path $env:LOCALAPPDATA Programs
    $pf=$env:ProgramFiles
    $git=Check-Program git.exe Git.Git 'version 2\.' @("$pf\Git\cmd\git.exe","$apps\Git\cmd\git.exe") 'Git for Windows with SHA-256'
    if ($git) {
        $null=Invoke-SetupStep $git @('rev-parse','--show-object-format') 'Git repository'
    }
    $node=Check-Program node.exe OpenJS.NodeJS.LTS '^v(22\.(1[89]|[2-9]\d)|2[4-9]|[3-9]\d)\.' @("$pf\nodejs\node.exe","$apps\node-v*\node.exe") 'Use Node 24 LTS or check package.json'
    if ($node) {
        $env:Path=(Split-Path $node)+";"+$env:Path
        $npm=Check-Program npm.cmd '' '^\d+\.' @() 'Use npm supplied with Node'
        if ($npm) {
            $missing=!(Test-Path node_modules/.package-lock.json)
            if ($Install -and $missing -and !(Test-Path node_modules)) {
                $null=Invoke-SetupStep $npm @('ci') 'npm ci'
            }
            & $node -e "const fs=require('fs'),p=require('./package-lock.json').packages;let bad=0;for(const [dir,m] of Object.entries(p)){if(!dir||m.optional&&!fs.existsSync(dir))continue;try{if(JSON.parse(fs.readFileSync(dir+'/package.json')).version!==m.version)bad++}catch{bad++}}process.exitCode=bad?1:0"
            Report-Component 'package-lock.json' 'locked versions. Review partial node_modules before npm ci' ($LASTEXITCODE -eq 0)
        }
    }
    $py=Check-Program python.exe '' '^Python 3\.(1[2-9])\.' @("$apps\Python\Python3*\python.exe") 'Python >= 3.12'
    $python312=Find-Program 'python312.exe' @("$apps\Python\Python312\python.exe","$pf\Python312\python.exe")
    if (!$python312 -and (Get-Command py.exe -ErrorAction SilentlyContinue)) {
        try { $python312=& py.exe -3.12 -c 'import sys;print(sys.executable)' 2>$null } catch { $python312=$null }
    }
    if (!$python312 -and $Install -and (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        $null=Invoke-SetupStep winget.exe @('install','--id','Python.Python.3.12','--exact','--source','winget','--no-upgrade') 'Python 3.12'
        $python312=Find-Program 'python312.exe' @("$apps\Python\Python312\python.exe","$pf\Python312\python.exe")
    }
    if ($python312) {
        Report-Component 'Python 3.12' "$(& $python312 --version) $python312" ((& $python312 --version) -match '3\.12\.')
        $null=Invoke-SetupStep $python312 @('-m','pip','--version') 'pip'
        Check-PythonPackage $python312 pillow '13.0.0'
        Check-PythonPackage $python312 numpy '2.6.0'
        $venv=Join-Path $root '.graphify-venv'
        if ($Install -and !(Test-Path $venv)) {
            $null=Invoke-SetupStep $python312 @('-m','venv',$venv) 'Graphify venv'
        }
        $interpreter=Join-Path $venv 'Scripts/python.exe'
        if (Test-Path $interpreter) {
            Check-PythonPackage $interpreter graphifyy '0.9.133'
            $null=Invoke-SetupStep $interpreter @('-c',"import sys,importlib.metadata as m;assert sys.version_info[:2]==(3,12) and sys.prefix!=sys.base_prefix and m.version('graphifyy')=='0.9.133'") 'Graphify compatible'
        } else {Report-Component 'Graphify' 'create isolated .graphify-venv with Python 3.12' $false}
    } else {Report-Component 'Python 3.12' 'install from python.org' $false}
    [array]$paths=foreach ($drive in Get-PSDrive -PSProvider FileSystem) {Join-Path $drive.Root 'Blender */blender.exe'}
    $blender=Check-Program blender.exe BlenderFoundation.Blender '^Blender 5\.3\.' ($paths+@("$pf\Blender Foundation\Blender *\blender.exe","$apps\Blender Foundation\Blender *\blender.exe")) 'Reference Blender 5.3.1'
    $null=Check-Program rtk.exe rtk-ai.rtk 'rtk 1\.' @("$env:LOCALAPPDATA\Microsoft\WinGet\Links\rtk.exe") 'RTK 1.4.0'
    $codex=Check-Program codex.exe '' 'codex' @("$apps\OpenAI\Codex\bin\codex.exe") 'Official Codex CLI or Codex app'
    $cli=Join-Path $env:LOCALAPPDATA 'MMORPGG-CLI'
    if (!$codex -and (Test-Path "$cli\node_modules\.bin\codex.cmd")) {
        $codex=Check-Program codex.cmd '' 'codex' @("$cli\node_modules\.bin\codex.cmd") 'Codex CLI'
    }
    if ($Install -and !$codex -and $npm -and !(Test-Path $cli)) {
        $null=Invoke-SetupStep $npm @('install','--prefix',"$env:LOCALAPPDATA\MMORPGG-CLI",'@openai/codex') 'Codex CLI (local)'
    }
    $null=Check-Program Antigravity.exe Google.Antigravity '\d' @("$apps\Antigravity\Antigravity.exe","$pf\Antigravity\Antigravity.exe") 'antigravity.google/download'
    $null=Check-Program Obsidian.exe Obsidian.Obsidian '\d' @("$apps\Obsidian\Obsidian.exe","$pf\Obsidian\Obsidian.exe") 'obsidian.md/download'
    $null=Check-Program gh.exe GitHub.cli 'gh version' @("$pf\GitHub CLI\gh.exe") 'GitHub CLI'
    $null=Check-Program 7z.exe 7zip.7zip '7-Zip' @("$pf\7-Zip\7z.exe") '7-Zip'
    $vc=Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64' -ErrorAction SilentlyContinue
    if ($Install -and !$vc -and (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        $null=Invoke-SetupStep winget.exe @('install','--id','Microsoft.VCRedist.2015+.x64','--exact','--source','winget','--no-upgrade') 'Visual C++ runtime'
        $vc=Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64' -ErrorAction SilentlyContinue
    }
    Report-Component 'Visual C++ x64' "$($vc.Version) / Microsoft.VCRedist.2015+.x64" ($vc.Installed -eq 1)
    $server=Find-Program mcp-for-blender.exe @("$apps\MMORPGG-Blender-MCP\Scripts\mcp-for-blender.exe")
    $addon=Get-Item "$env:APPDATA\Blender Foundation\Blender\*\scripts\addons\blender_mcp.py" -ErrorAction SilentlyContinue
    $mcpFolder=Join-Path $apps 'MMORPGG-Blender-MCP'
    if ($Install -and !$server -and $python312 -and !(Test-Path $mcpFolder)) {
        if (Invoke-SetupStep $python312 @('-m','venv',$mcpFolder) 'Blender MCP venv') {
            $null=Invoke-SetupStep "$mcpFolder\Scripts\python.exe" @('-m','pip','install','mcp-for-blender==2.7.1') 'Blender MCP server'
            $server=Find-Program mcp-for-blender.exe @("$mcpFolder\Scripts\mcp-for-blender.exe")
        }
    }
    Report-Component 'Blender MCP' "Optional server $server / addon $($addon.Name). Verify enablement in Blender." (!!$server -and !!$addon)
    $skills=Get-ChildItem .agents/skills -Directory
    Report-Component 'Skill directories' $skills.Count ($skills.Count -ge 10)
    foreach ($skill in $skills) {
        Report-Component 'Skill' $skill.Name (Test-Path (Join-Path $skill.FullName 'SKILL.md'))
    }
    Report-Component 'Obsidian Git' 'Open docs as vault' (Test-Path docs/.obsidian/plugins/obsidian-git/main.js)
    if ($git -and (Test-Path .graphify-venv/Scripts/graphify.exe)) {
        $null=Invoke-SetupStep '.\.graphify-venv\Scripts\graphify.exe' @('--version') 'Graphify CLI'
    }
    Report-Component 'Graphify index' 'SOURCE_COMMIT' (Test-Path graphify-out/SOURCE_COMMIT)
    $converterPy=if ($python312) {$python312} else {$py}
    $tkOk=$false
    $pywOk=$false
    if ($converterPy) {
        $tkLines=@(& $converterPy -c 'import tkinter; print(tkinter.TkVersion)' 2>$null)
        $tkExit=$LASTEXITCODE
        $tkVer=($tkLines | Select-Object -First 1)
        $tkOk=($tkExit -eq 0 -and !!$tkVer)
        Report-Component 'Python Tkinter' "$(if ($tkOk) {"Tk $tkVer [$converterPy]"} else {'missing tcl/tk support'})" $tkOk
        $pywPath=Join-Path (Split-Path $converterPy -Parent) 'pythonw.exe'
        $pywOk=Test-Path $pywPath
        Report-Component 'pythonw.exe' "$(if ($pywOk) {$pywPath} else {'missing beside Python'})" $pywOk
    } else {
        Report-Component 'Python Tkinter' 'Python 3.12+ required' $false
    }
    $converterFiles=@('ForgeAssetConverter.cmd','tools/forge_asset_converter.py','tools/forge_prepare.py','tools/forge_blender.py')
    $missingConverter=$converterFiles | Where-Object { !(Test-Path (Join-Path $root $_)) }
    $converterReady=($missingConverter.Count -eq 0) -and $tkOk -and $pywOk -and !!$blender
    Report-Component 'Forge Asset Converter' "$(if ($converterReady) {'launcher, GUI, pipeline and Blender ready'} else {"review missing: $($missingConverter -join ', ')"})" $converterReady
    Write-Host "Log $Log / review $script:issues"
} finally {
    Pop-Location
}
