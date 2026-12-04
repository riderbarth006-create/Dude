@echo off
cd /d "%~dp0"
echo ==========================================
echo       BRODDSTER LIVE TRIVIA - LOCAL
 echo ==========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Install the LTS version from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First-time setup: installing required files...
  call npm install
  if errorlevel 1 (
    echo Installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)
start "Broddster Trivia Host" http://localhost:3000/host
echo The host page should open in your browser.
echo Keep this black window open while testing.
echo Local address: http://localhost:3000/host
node server.js
pause
