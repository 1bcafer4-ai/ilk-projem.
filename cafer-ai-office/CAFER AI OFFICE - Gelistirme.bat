@echo off
title CAFER AI OFFICE - Gelistirme
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1" -Mode dev
pause
