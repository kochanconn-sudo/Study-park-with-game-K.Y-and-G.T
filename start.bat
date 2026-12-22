@echo off
echo ====================================================
echo   Starting NEON ARCADE 20 Multiplayer Server...
echo   Opening http://localhost:8080 in your browser
echo ====================================================
start "" "http://localhost:8080"
python "%~dp0server.py"
pause
