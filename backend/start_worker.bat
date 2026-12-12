
@echo off
setlocal

cd /d "%~dp0"

title AutoHeal AI - Recovery Worker

echo ==========================================
echo AUTOHEAL AI 3.0 - RECOVERY WORKER
echo ==========================================
echo.
echo [1] Standard Recovery - Low Resource
echo [2] Local AI Recovery - Ollama
echo [3] Configuration Check Only
echo [4] Exit
echo.

if not exist ".venv\Scripts\python.exe" (
    echo [FAIL] Python virtual environment missing.
    pause
    exit /b 1
)

choice /c 1234 /n /m "Select mode: "

if errorlevel 4 goto finish
if errorlevel 3 goto check
if errorlevel 2 goto ai
if errorlevel 1 goto standard

:standard
echo.
echo Starting deterministic recovery worker...
echo Ollama is not required in this mode.
echo.

".venv\Scripts\python.exe" run_recovery_worker.py --run

goto finish

:ai
echo.
echo Starting local AI recovery worker...
echo Ensure Ollama is available before continuing.
echo.

".venv\Scripts\python.exe" run_recovery_worker.py --local-ai --run

goto finish

:check
echo.
echo Checking worker configuration...
echo.

".venv\Scripts\python.exe" run_recovery_worker.py --local-ai --check

goto finish

:finish
echo.
echo Recovery worker launcher finished.
pause
endlocal

