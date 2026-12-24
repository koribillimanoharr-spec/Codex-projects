@echo off
setlocal
cd /d "%~dp0"
set "PYTHON_EXE="
if exist "%LocalAppData%\Programs\Python\Python311\python.exe" set "PYTHON_EXE=%LocalAppData%\Programs\Python\Python311\python.exe"
if not defined PYTHON_EXE for /f "delims=" %%P in ('where py 2^>nul') do if not defined PYTHON_EXE set "PYTHON_EXE=%%P"
if not defined PYTHON_EXE (
  echo Python was not found. Open index.html directly or install Python 3.
  pause
  exit /b 1
)
start "Flippy local server" /min "%PYTHON_EXE%" -m http.server 8765 --directory "%~dp0"
timeout /t 2 /nobreak >nul
start "" http://localhost:8765/
endlocal

