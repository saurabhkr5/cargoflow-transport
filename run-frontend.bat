@echo off
title CargoFlow Enterprise Frontend
cd /d "%~dp0frontend"
echo Checking for Node.js / npm...
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo.
    echo [NOTICE] Node.js is not yet installed on this PC.
    echo To install it automatically in 1 minute, open PowerShell and run:
    echo     winget install OpenJS.NodeJS.LTS
    echo.
    echo Or download from: https://nodejs.org
    echo.
    pause
    exit /b
)

echo Starting CargoFlow Frontend Dashboard on http://localhost:5173 ...
if not exist node_modules (
    echo Installing frontend packages...
    call npm install
)
call npm run dev
pause
