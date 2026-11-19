@echo off
title CargoFlow Test Suite
cd /d "%~dp0"
set PYTHONPATH=backend
echo Running 11 automated enterprise tests...
backend\.venv\Scripts\pytest.exe backend\tests\test_api.py -v
echo.
pause
