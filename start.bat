@echo off
cd /d "%~dp0"
title 量化基金助手

echo.
echo   ============================================
echo      Quant Fund Tracker - One Click Start
echo   ============================================
echo.

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Install Python 3.10+
    pause
    exit /b 1
)
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install Node.js 16+
    pause
    exit /b 1
)

:: ---- venv + backend deps ----
if not exist "backend\venv\Scripts\python.exe" (
    echo [1/3] Creating Python virtual environment...
    python -m venv backend\venv
)
echo [1/3] Installing backend dependencies...
backend\venv\Scripts\python.exe -m pip install -q -r backend\requirements.txt

:: ---- frontend deps ----
if not exist "frontend\node_modules" (
    echo [2/3] Installing frontend dependencies...
    cd frontend
    call npm install
    cd ..
)

:: ---- clear stale vite cache ----
if exist "frontend\node_modules\.vite" (
    rmdir /s /q "frontend\node_modules\.vite" 2>nul
)

echo.
echo [3/3] Starting services...
echo.

node dev.js
pause
