@echo off
cd /d %~dp0frontend
echo.
echo  === RELEASE STUDIO FRONTEND ===
echo  App: http://localhost:5175
echo.
if not exist node_modules (
    echo  Installing dependencies...
    npm install
)
npm run dev -- --port 5175
