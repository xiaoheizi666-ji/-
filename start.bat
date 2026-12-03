@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22.5 or later first & pause & exit /b 1)
start "" http://127.0.0.1:3210
node server.js
pause
