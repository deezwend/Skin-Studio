@echo off
cd /d "%~dp0"
set "SKIN_STUDIO_DATA=%~dp0studio-data"
start "" "%~dp0release\app\Skin Studio.exe"
