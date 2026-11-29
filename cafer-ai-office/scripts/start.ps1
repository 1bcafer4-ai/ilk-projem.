# CAFER AI OFFICE — uygulamayı başlatır (Windows PowerShell)
#   Kullanım modu (varsayılan):  start.ps1
#   Geliştirme modu:             start.ps1 -Mode dev
param([ValidateSet("prod", "dev")][string]$Mode = "prod")

$Root  = Split-Path -Parent $PSScriptRoot
$Front = Join-Path $Root "frontend"
$Back  = Join-Path $Root "backend"
$Py    = Join-Path $Back ".venv\Scripts\python.exe"
$Url   = "http://127.0.0.1:3000"
$env:NEXT_TELEMETRY_DISABLED = "1"

if (-not (Test-Path $Py) -or -not (Test-Path (Join-Path $Front "node_modules"))) {
  Write-Host "Kurulum bulunamadı. Önce scripts\setup.ps1 dosyasını çalıştırın." -ForegroundColor Red
  exit 1
}

# Kullanım modu hazır paket ister; yoksa bir kez hazırlanır.
# Not: BUILD_ID tek başına yeterli değil (eski geliştirme modu da bırakabiliyor);
# required-server-files.json yalnızca "next build" ile oluşur.
$built = (Test-Path (Join-Path $Front ".next\BUILD_ID")) -and (Test-Path (Join-Path $Front ".next\required-server-files.json"))
if ($Mode -eq "prod" -and -not $built) {
  Write-Host "İlk çalıştırma: uygulama hazırlanıyor (yaklaşık 1 dakika)..." -ForegroundColor Cyan
  Push-Location $Front
  & npm.cmd run build
  $code = $LASTEXITCODE
  Pop-Location
  if ($code -ne 0) { Write-Host "Hazırlama başarısız. Yukarıdaki hata mesajını kontrol edin." -ForegroundColor Red; exit 1 }
}

$modeName = if ($Mode -eq "prod") { "kullanım modu" } else { "geliştirme modu" }
Write-Host "CAFER AI OFFICE başlatılıyor ($modeName)..." -ForegroundColor Cyan

$back = Start-Process -PassThru -NoNewWindow -WorkingDirectory $Back -FilePath $Py `
  -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"
$npmScript = if ($Mode -eq "prod") { "start" } else { "dev" }
$front = Start-Process -PassThru -NoNewWindow -WorkingDirectory $Front -FilePath "npm.cmd" -ArgumentList "run", $npmScript

try {
  # Arayüz ve backend hazır olana kadar bekle (en fazla 2 dakika), sonra tarayıcıyı aç.
  $ready = $false
  for ($i = 0; $i -lt 120; $i++) {
    Start-Sleep -Seconds 1
    if ($front.HasExited -or $back.HasExited) { break }
    try {
      $r = Invoke-WebRequest -Uri "$Url/api/health" -UseBasicParsing -TimeoutSec 3
      if ($r.StatusCode -eq 200) { $ready = $true; break }
    } catch { }
  }
  if (-not $ready) {
    Write-Host "Uygulama başlatılamadı. Yukarıdaki hata mesajlarını kontrol edin." -ForegroundColor Red
    return
  }
  Start-Process $Url
  Write-Host ""
  Write-Host "CAFER AI OFFICE açık: $Url" -ForegroundColor Green
  Write-Host "Kapatmak için bu pencereyi kapatın." -ForegroundColor Green
  Write-Host ""
  Wait-Process -Id $front.Id
} finally {
  foreach ($p in @($front, $back)) {
    if ($p -and -not $p.HasExited) { & taskkill.exe /PID $p.Id /T /F *> $null }
  }
}
