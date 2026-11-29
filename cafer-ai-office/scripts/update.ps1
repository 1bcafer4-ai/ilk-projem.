# CAFER AI OFFICE — güncellemeleri indirir ve uygulamayı yeniden hazırlar (Windows PowerShell)
$Root = Split-Path -Parent $PSScriptRoot
$env:NEXT_TELEMETRY_DISABLED = "1"

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }
function Fail($msg) { Write-Host ""; Write-Host "HATA: $msg" -ForegroundColor Red; exit 1 }

# Uygulama açıkken hazırlama yapılamaz
try {
  Invoke-WebRequest -Uri "http://127.0.0.1:3000" -UseBasicParsing -TimeoutSec 2 | Out-Null
  Fail "CAFER AI OFFICE şu an açık. Önce uygulamanın penceresini kapatın, sonra tekrar deneyin."
} catch { }

Set-Location $Root
Step "Güncellemeler indiriliyor"
& git pull
if ($LASTEXITCODE -ne 0) { Fail "Güncellemeler indirilemedi (git pull). İnternet bağlantınızı kontrol edin." }

Step "Python paketleri kontrol ediliyor"
& (Join-Path $Root "backend\.venv\Scripts\python.exe") -m pip install -q --disable-pip-version-check -r (Join-Path $Root "backend\requirements.txt")
if ($LASTEXITCODE -ne 0) { Fail "Python paketleri kurulamadı." }

Step "Web paketleri kontrol ediliyor"
Set-Location (Join-Path $Root "frontend")
& npm.cmd install --no-fund --no-audit
if ($LASTEXITCODE -ne 0) { Fail "Web paketleri kurulamadı." }

Step "Uygulama hazırlanıyor (yaklaşık 1 dakika)"
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { Fail "Uygulama hazırlanamadı." }

Write-Host ""
Write-Host "Güncelleme tamam. CAFER AI OFFICE kısayoluyla açabilirsiniz." -ForegroundColor Green
