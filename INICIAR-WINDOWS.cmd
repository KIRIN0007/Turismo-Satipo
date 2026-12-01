@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Instala Node.js 22 o superior desde https://nodejs.org y vuelve a ejecutar.
 pause
 exit /b 1
)
echo Abre http://localhost:10000 en tu navegador. Cierra con Ctrl+C.
node --env-file-if-exists=.env server.mjs
pause
