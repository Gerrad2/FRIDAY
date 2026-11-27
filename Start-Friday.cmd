@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules\vite\bin\vite.js" (
  echo Friday dependencies are not installed yet.
  echo Run npm.cmd ci in this folder first.
  pause
  exit /b 1
)

set "VITE_BACKEND=bridge"
set "JARVIS_FILE_ROOTS=%USERPROFILE%\Desktop"
set "JARVIS_ALLOW_WRITES=0"
set "JARVIS_MCP_SERVERS=__none__"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\startup-launch.ps1"
