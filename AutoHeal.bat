
@echo off
setlocal EnableExtensions

cd /d "%~dp0"

set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "CUSTOMER=%ROOT%customer"
set "ADMIN=%ROOT%admin"
set "PYTHON=%BACKEND%\.venv\Scripts\python.exe"

title AutoHeal AI 3.0 - Project Launcher

:menu
cls

echo ==================================================
echo              AUTOHEAL AI 3.0
echo           PROJECT CONTROL CENTER
echo ==================================================
echo.
echo  [1] Complete lightweight demo
echo  [2] Complete local AI demo
echo.
echo  [3] Start backend only
echo  [4] Start customer website only
echo  [5] Start admin dashboard only
echo  [6] Start standard recovery worker
echo  [7] Start local AI recovery worker
echo.
echo  [8] Offline project verification
echo  [9] Sequential production builds
echo  [0] Exit
echo.
echo ==================================================
echo.

choice /c 1234567890 /n /m "Select an option: "

if errorlevel 10 goto finish
if errorlevel 9 goto builds
if errorlevel 8 goto verify
if errorlevel 7 goto worker_ai
if errorlevel 6 goto worker_standard
if errorlevel 5 goto admin
if errorlevel 4 goto customer
if errorlevel 3 goto backend
if errorlevel 2 goto full_ai
if errorlevel 1 goto full_standard

goto menu

:preflight

if not exist "%PYTHON%" (
    echo [FAIL] Backend virtual environment missing.
    exit /b 1
)

if not exist "%BACKEND%\.env" (
    echo [FAIL] Backend environment missing.
    exit /b 1
)

if not exist "%CUSTOMER%\node_modules" (
    echo [FAIL] Customer dependencies missing.
    exit /b 1
)

if not exist "%ADMIN%\node_modules" (
    echo [FAIL] Admin dependencies missing.
    exit /b 1
)

node "%ROOT%verify_project.cjs"

if errorlevel 1 exit /b 1

exit /b 0

:full_standard

echo.
echo Starting lightweight AutoHeal demo...
echo Ollama will NOT be started.
echo Ensure no duplicate servers or workers are running.

call :preflight

if errorlevel 1 goto failed

call :launch_backend
timeout /t 5 /nobreak >nul

call :launch_worker_standard
timeout /t 3 /nobreak >nul

call :launch_customer
timeout /t 5 /nobreak >nul

call :launch_admin

goto started

:full_ai

echo.
echo Starting local AI demonstration.
echo This mode requires additional system memory.
echo Ensure no duplicate servers or workers are running.

call :preflight

if errorlevel 1 goto failed

where ollama >nul 2>&1

if errorlevel 1 (
    echo [FAIL] Ollama executable not found.
    goto failed
)

echo.
echo Ensure Ollama is running before continuing.
echo The model will load only when requested.
pause

call :launch_backend
timeout /t 5 /nobreak >nul

call :launch_worker_ai
timeout /t 3 /nobreak >nul

call :launch_customer
timeout /t 5 /nobreak >nul

call :launch_admin

goto started

:backend
call :launch_backend
goto started

:customer
call :launch_customer
goto started

:admin
call :launch_admin
goto started

:worker_standard
call :launch_worker_standard
goto started

:worker_ai
call :launch_worker_ai
goto started

:launch_backend

start "AutoHeal Backend" /D "%BACKEND%" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --log-level info"

exit /b 0

:launch_customer

start "AutoHeal Customer" /D "%CUSTOMER%" cmd /k "npm run web -- --port 8081"

exit /b 0

:launch_admin

start "AutoHeal Admin" /D "%ADMIN%" cmd /k "npm run dev -- --port 3000"

exit /b 0

:launch_worker_standard

start "AutoHeal Recovery Worker" /D "%BACKEND%" cmd /k ".venv\Scripts\python.exe run_recovery_worker.py --run"

exit /b 0

:launch_worker_ai

start "AutoHeal AI Recovery Worker" /D "%BACKEND%" cmd /k ".venv\Scripts\python.exe run_recovery_worker.py --local-ai --run"

exit /b 0

:verify

echo.
node "%ROOT%verify_project.cjs"

pause
goto menu

:builds

echo.
echo Production build mode.
echo Close all servers and Ollama before continuing.
pause

echo.
echo [1/3] Backend compilation

pushd "%BACKEND%"

"%PYTHON%" -m compileall -q app run_recovery_worker.py

if errorlevel 1 (
    popd
    goto failed
)

popd

echo.
echo [2/3] Customer production build

pushd "%CUSTOMER%"

call npm run typecheck

if errorlevel 1 (
    popd
    goto failed
)

call npm run build

if errorlevel 1 (
    popd
    goto failed
)

popd

echo.
echo [3/3] Admin production build

pushd "%ADMIN%"

call npm run build

if errorlevel 1 (
    popd
    goto failed
)

popd

echo.
echo ==========================================
echo ALL PRODUCTION BUILD COMMANDS PASSED
echo ==========================================

pause
goto menu

:started

echo.
echo ==========================================
echo SERVICE STARTUP REQUESTED
echo ==========================================
echo.
echo Backend:
echo http://localhost:8000
echo.
echo API documentation:
echo http://localhost:8000/docs
echo.
echo Customer website:
echo http://localhost:8081
echo.
echo Admin dashboard:
echo http://localhost:3000
echo.
echo Check the service terminals for readiness.
echo.
echo To stop a service, press Ctrl+C in its terminal.
echo Do not start duplicate recovery workers.
echo.

pause
goto menu

:failed

echo.
echo [FAIL] Operation could not be completed.
echo Review the preceding error message.
echo.

pause
goto menu

:finish

endlocal
exit /b 0
