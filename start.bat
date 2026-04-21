@echo off
setlocal

set BE_PORT=8002
set FE_PORT=5175
set ROOT=%~dp0

echo.
echo  === RELEASE STUDIO ===
echo  BE: http://localhost:%BE_PORT%
echo  FE: http://localhost:%FE_PORT%
echo  API docs: http://localhost:%BE_PORT%/docs
echo.

:: --- Kill any process already on our ports ---
echo  Freeing ports %BE_PORT% and %FE_PORT%...

for /f "tokens=5" %%p in ('netstat -ano 2^>nul ^| findstr ":%BE_PORT% " ^| findstr "LISTENING"') do (
    taskkill /PID %%p /F >nul 2>&1
)
for /f "tokens=5" %%p in ('netstat -ano 2^>nul ^| findstr ":%FE_PORT% " ^| findstr "LISTENING"') do (
    taskkill /PID %%p /F >nul 2>&1
)

timeout /t 1 /nobreak >nul

:: --- Start Backend ---
echo  Starting backend...
start "RS-Backend" cmd /k "%ROOT%_start_be.bat"

:: --- Start Frontend ---
if exist "%ROOT%frontend\package.json" (
    echo  Starting frontend...
    start "RS-Frontend" cmd /k "%ROOT%_start_fe.bat"
) else (
    echo.
    echo  [!] frontend\ not scaffolded yet. Backend only.
    echo      To add frontend:
    echo        cd %ROOT%
    echo        npm create vite@latest frontend -- --template react
    echo      Then re-run start.bat
    echo.
)

:: --- Open browser after BE warms up ---
timeout /t 4 /nobreak >nul
start "" "http://localhost:%BE_PORT%/docs"

echo.
echo  Running. Use kill.bat to stop.
echo.
endlocal
