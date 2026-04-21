@echo off
cd /d %~dp0backend
echo.
echo  === RELEASE STUDIO BACKEND ===
echo  API:      http://localhost:8002
echo  API docs: http://localhost:8002/docs
echo.
pip install -r requirements.txt -q
uvicorn api.main:app --host 127.0.0.1 --port 8002 --reload
