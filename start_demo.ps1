# Launches HerdSense AI Backend (8000) and Frontend (5173) in separate PowerShell windows.
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendPython = Join-Path $Root "backend\.venv\Scripts\python.exe"

if (-not (Test-Path $BackendPython)) {
    Write-Error "Backend virtual environment not found at $BackendPython. See README.md for setup steps."
    exit 1
}

Write-Host "Starting HerdSense AI FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\backend'; & '$BackendPython' -m uvicorn app.main:app --reload --port 8000"

Write-Host "Starting HerdSense AI React frontend on http://127.0.0.1:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\frontend'; npm run dev"

Write-Host ""
Write-Host "Optional: run the virtual IoT sensor simulator in this terminal:" -ForegroundColor Yellow
Write-Host "  & '$BackendPython' '$Root\simulator\sensor_simulator.py' --interval 4 --scenario normal"
