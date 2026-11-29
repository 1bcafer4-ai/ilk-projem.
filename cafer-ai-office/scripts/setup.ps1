# CAFER AI OFFICE — ilk kurulum (Windows PowerShell)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "==> Backend: Python sanal ortamı ve bağımlılıklar"
Set-Location "$Root\backend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip | Out-Null
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

Write-Host "==> Frontend: npm bağımlılıkları"
Set-Location "$Root\frontend"
npm install

Write-Host "Kurulum tamam. Başlatmak için: .\scripts\start.ps1"
