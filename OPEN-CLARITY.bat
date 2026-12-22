@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if %errorlevel%==0 goto use_py
where python >nul 2>&1
if %errorlevel%==0 goto use_python
echo Python was not found. Install Python or run the server command in README.md.
pause
exit /b 1

:use_py
start "Clarity local server" /min cmd /k "cd /d ""%~dp0"" && py -m http.server 8000 --bind 127.0.0.1"
goto open_browser

:use_python
start "Clarity local server" /min cmd /k "cd /d ""%~dp0"" && python -m http.server 8000 --bind 127.0.0.1"

:open_browser
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8000"
echo Clarity is running at http://127.0.0.1:8000
 echo Keep the minimized local-server window open while using Clarity.
exit /b 0
