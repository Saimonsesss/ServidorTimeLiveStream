@echo off
setlocal
cd /d "%~dp0"

echo [1/4] Buscando Python...
where python >nul 2>nul || where py >nul 2>nul
if errorlevel 1 (
  echo.
  echo ERROR: No se encontro Python. Instala Python 3.x y vuelve a correr este script.
  echo https://www.python.org/downloads/windows/
  pause
  exit /b 1
)

echo [2/4] Creando entorno virtual...
if exist venv (
  echo   Ya existe venv\  (saltando)
) else (
  (python -m venv venv) || (py -3 -m venv venv)
)

echo [3/4] Instalando dependencias...
call venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt

echo [4/4] Abriendo puerto 5051 en el firewall (si no existe)...
netsh advfirewall firewall show rule name="LiveTiming5051" >nul 2>nul
if errorlevel 1 (
  netsh advfirewall firewall add rule name="LiveTiming5051" dir=in action=allow protocol=TCP localport=5051 >nul
)

echo.
echo Listo. Para iniciar el servidor ejecuta: run_server.bat
pause
