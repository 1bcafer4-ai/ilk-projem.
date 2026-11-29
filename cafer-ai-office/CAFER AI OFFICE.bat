@echo off
REM CAFER AI OFFICE - cift tiklayinca uygulamayi baslatir ve tarayiciyi acar.
REM Kapatmak icin acilan siyah pencereyi kapatin.
title CAFER AI OFFICE
cd /d "%~dp0"
start "" cmd /c "timeout /t 12 /nobreak >nul & start http://localhost:3000"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1"
pause
