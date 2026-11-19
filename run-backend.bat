@echo off
title CargoFlow Enterprise Backend
echo Starting CargoFlow Enterprise API Server on http://localhost:8000 ...
cd /d "%~dp0"
set PYTHONPATH=backend
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
pause
