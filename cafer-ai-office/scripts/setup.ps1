# CAFER AI OFFICE — ilk kurulum (Windows PowerShell)
$Root = Split-Path -Parent $PSScriptRoot
$env:NEXT_TELEMETRY_DISABLED = "1"

function Fail($msg) { Write-Host "HATA: $msg" -ForegroundColor Red; exit 1 }

Write-Host "==> Backend: Python sanal ortamı ve bağımlılıklar" -ForegroundColor Cyan
Set-Location (Join-Path $Root "backend")
& python -m venv .venv
if ($LASTEXITCODE -ne 0) { Fail "Python sanal ortamı oluşturulamadı." }
& .\.venv\Scripts\python.exe -m pip install --upgrade pip | Out-Null
& .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
if ($LASTEXITCODE -ne 0) { Fail "Python paketleri kurulamadı." }
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

Write-Host "==> Frontend: web paketleri" -ForegroundColor Cyan
Set-Location (Join-Path $Root "frontend")
& npm.cmd install
if ($LASTEXITCODE -ne 0) { Fail "Web paketleri kurulamadı." }

Write-Host "==> Uygulama hazırlanıyor (yaklaşık 1 dakika)" -ForegroundColor Cyan
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { Fail "Uygulama hazırlanamadı." }

Write-Host "Kurulum tamam. 'CAFER AI OFFICE.bat' dosyasına çift tıklayarak başlatabilirsiniz." -ForegroundColor Green
