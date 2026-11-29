# CAFER AI OFFICE — backend (8000) ve frontend (3000) birlikte başlatır (Windows PowerShell)
$Root = Split-Path -Parent $PSScriptRoot

$backend = Start-Process -PassThru -NoNewWindow -WorkingDirectory "$Root\backend" `
  -FilePath "$Root\backend\.venv\Scripts\python.exe" `
  -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"

try {
  Set-Location "$Root\frontend"
  Write-Host "CAFER AI OFFICE -> http://localhost:3000"
  npm run dev
} finally {
  Stop-Process -Id $backend.Id -ErrorAction SilentlyContinue
}
