@echo off
title Mumbai Weather Watch Server
echo ========================================================
echo  Starting Mumbai Weather Watch & Citizen Radar Server...
echo ========================================================
cd /d "%~dp0"

echo.
echo Opening Web Application in your default browser...
start "" http://localhost:3000

echo.
echo Server is running! Press Ctrl+C in this window to stop.
node server.js
pause
