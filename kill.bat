@echo off
set BE_PORT=8002
set FE_PORT=5175

echo  Killing Release Studio on ports %BE_PORT% and %FE_PORT%...

for /f "tokens=5" %%p in ('netstat -ano 2^>nul ^| findstr ":%BE_PORT% " ^| findstr "LISTENING"') do (
    echo  Killing PID %%p (port %BE_PORT%)
    taskkill /PID %%p /F >nul 2>&1
)
for /f "tokens=5" %%p in ('netstat -ano 2^>nul ^| findstr ":%FE_PORT% " ^| findstr "LISTENING"') do (
    echo  Killing PID %%p (port %FE_PORT%)
    taskkill /PID %%p /F >nul 2>&1
)

echo  Done.
