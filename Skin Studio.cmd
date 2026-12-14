@echo off
cd /d "%~dp0"
if not exist "node_modules\pngjs" (
 call npm.cmd ci
 if errorlevel 1 goto failed
)
if not exist "dist\index.html" (
 call npm.cmd run build
 if errorlevel 1 goto failed
)
node launch.mjs
if errorlevel 1 goto failed
exit /b
:failed
pause
