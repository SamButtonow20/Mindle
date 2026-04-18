# Motherloot dev launcher - run this from PowerShell to start the game
# Clears ELECTRON_RUN_AS_NODE which breaks Electron when set by parent processes

$env:ELECTRON_RUN_AS_NODE = $null
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue

Write-Host "Starting Vite dev server..." -ForegroundColor Cyan
$vite = Start-Process -FilePath "node" -ArgumentList "node_modules/.bin/vite" -WorkingDirectory $PSScriptRoot -PassThru -WindowStyle Normal

Write-Host "Waiting for Vite to be ready on port 5173..." -ForegroundColor Yellow
$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    try {
        $null = Invoke-WebRequest -Uri "http://localhost:5173" -TimeoutSec 1 -ErrorAction Stop
        $ready = $true
        break
    } catch {}
}

if (-not $ready) {
    Write-Host "Vite did not start in time. Check for errors." -ForegroundColor Red
    exit 1
}

Write-Host "Launching Motherloot..." -ForegroundColor Green
$env:ELECTRON_RENDERER_URL = "http://localhost:5173"
& "$PSScriptRoot\node_modules\electron\dist\electron.exe" "$PSScriptRoot"

# Cleanup vite when electron exits
Stop-Process -Id $vite.Id -ErrorAction SilentlyContinue
