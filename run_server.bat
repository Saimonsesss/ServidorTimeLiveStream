@echo off
setlocal
cd /d "%~dp0"

if not exist venv\Scripts\activate (
  echo No hay entorno virtual. Ejecuta primero setup_env.bat
  pause
  exit /b 1
)

if not exist app.py (
  echo FALTA app.py en %CD%
  echo Copia tu app.py y vuelve a ejecutar este script.
  pause
  exit /b 1
)

call venv\Scripts\activate
python app.py
