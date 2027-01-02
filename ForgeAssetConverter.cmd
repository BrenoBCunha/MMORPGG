@echo off
setlocal EnableExtensions EnableDelayedExpansion

rem Forge Asset Converter - Launcher portavel para Windows (M2.7.3e-R3.1d)
rem Detecta raiz do repositorio, Python 3.12+ com Tkinter e inicia a interface sem terminal.

set "REPO_ROOT=%~dp0"
set "APP_SCRIPT=%REPO_ROOT%tools\forge_asset_converter.py"

if not exist "%APP_SCRIPT%" (
    echo [ERRO] Arquivo nao encontrado: "%APP_SCRIPT%"
    pause
    exit /b 1
)

set "CONSOLE_MODE=0"
for %%A in (%*) do (
    if /I "%%~A"=="--check" set "CONSOLE_MODE=1"
    if /I "%%~A"=="--smoke-ui" set "CONSOLE_MODE=1"
    if /I "%%~A"=="--console" set "CONSOLE_MODE=1"
    if /I "%%~A"=="-h" set "CONSOLE_MODE=1"
    if /I "%%~A"=="--help" set "CONSOLE_MODE=1"
)

set "PY_EXE="
set "PYW_EXE="

rem 1. Prioriza .graphify-venv do repositorio (Python 3.12 isolado)
if exist "%REPO_ROOT%.graphify-venv\Scripts\python.exe" (
    call :TRY_PYTHON "%REPO_ROOT%.graphify-venv\Scripts\python.exe"
)

rem 2. Tenta py.exe launcher (3.12 primeiro, depois 3.x)
if not defined PY_EXE (
    where py.exe >nul 2>&1
    if not errorlevel 1 (
        for /f "usebackq delims=" %%P in (`py.exe -3.12 -c "import sys; print(sys.executable)" 2^>nul`) do (
            if not defined PY_EXE call :TRY_PYTHON "%%P"
        )
        if not defined PY_EXE (
            for /f "usebackq delims=" %%P in (`py.exe -3 -c "import sys; print(sys.executable)" 2^>nul`) do (
                if not defined PY_EXE call :TRY_PYTHON "%%P"
            )
        )
    )
)

rem 3. Tenta python.exe no PATH
if not defined PY_EXE (
    for /f "usebackq delims=" %%P in (`where python.exe 2^>nul`) do (
        if not defined PY_EXE call :TRY_PYTHON "%%P"
    )
)

rem 4. Procura instalacoes padrao do Python 3.x no Windows (sem caminhos fixos de usuario)
if not defined PY_EXE (
    for %%B in ("%LOCALAPPDATA%\Programs\Python" "%ProgramFiles%" "C:") do (
        if exist "%%~B" (
            for /f "delims=" %%D in ('dir /b /ad /o-n "%%~B\Python3*" 2^>nul') do (
                if not defined PY_EXE (
                    if exist "%%~B\%%D\python.exe" call :TRY_PYTHON "%%~B\%%D\python.exe"
                )
            )
        )
    )
)

if not defined PY_EXE (
    if "%CONSOLE_MODE%"=="1" (
        echo [ERRO] Python 3.12+ com Tkinter nao encontrado. Execute tools\setup-environment.ps1 -Diagnostic.
    ) else (
        powershell -NoProfile -WindowStyle Hidden -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Python 3.12+ com Tkinter nao foi encontrado neste computador. Execute tools\setup-environment.ps1 -Diagnostic para preparar o ambiente.', 'Forge Asset Converter', 'OK', 'Error')" >nul 2>&1
    )
    exit /b 1
)

if "%CONSOLE_MODE%"=="1" (
    "%PY_EXE%" "%APP_SCRIPT%" %*
    exit /b %ERRORLEVEL%
)

if defined PYW_EXE (
    start "" /B "%PYW_EXE%" "%APP_SCRIPT%" %*
    exit /b 0
)

start "" /B "%PY_EXE%" "%APP_SCRIPT%" %*
exit /b 0

:TRY_PYTHON
set "CAND=%~1"
if not exist "%CAND%" exit /b 1
"%CAND%" -c "import sys, tkinter; raise SystemExit(0 if sys.version_info >= (3, 12) else 1)" >nul 2>&1
if errorlevel 1 exit /b 1
set "PY_EXE=%CAND%"
for %%F in ("%CAND%") do set "CAND_DIR=%%~dpF"
if exist "%CAND_DIR%pythonw.exe" (
    set "PYW_EXE=%CAND_DIR%pythonw.exe"
)
exit /b 0
