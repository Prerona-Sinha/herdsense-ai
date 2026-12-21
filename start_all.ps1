# Launches backend (8000), frontend (5173) and the virtual IoT sensor simulator, each in its own PowerShell window.
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendPython = Join-Path $Root "backend\.venv\Scripts\python.exe"

if (-not (Test-Path $BackendPython)) {
    Write-Error "Backend virtual environment not found at $BackendPython. See README.md for setup steps."
    exit 1
}

Write-Host "Starting backend on http://127.0.0.1:8000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\backend'; & '$BackendPython' -m uvicorn app.main:app --reload --port 8000"

Write-Host "Waiting for the backend to be ready ..." -ForegroundColor Yellow
Start-Sleep -Seconds 6

Write-Host "Starting frontend on http://127.0.0.1:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\frontend'; npm run dev"

Write-Host "Starting sensor simulator (every 4 seconds, normal scenario) ..." -ForegroundColor Magenta
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root'; & '$BackendPython' '$Root\simulator\sensor_simulator.py' --interval 4 --scenario normal"

Start-Sleep -Seconds 4
Start-Process "http://127.0.0.1:5173/"

Write-Host ""
Write-Host "All three are running in separate windows. Close those windows to stop them." -ForegroundColor Green
