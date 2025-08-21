#!/usr/bin/env pwsh
$ErrorActionPreference = 'Stop'

# Build and start the stack
$env:DOCKER_BUILDKIT = '1'
docker compose up -d --build

# Show status
docker compose ps

Write-Host "`nApp is available at: http://localhost:3000"
Write-Host "Python server at: http://localhost:8001"

# Try to show the ngrok URL if enabled
function Get-NgrokUrl {
	try {
		$resp = Invoke-RestMethod -Uri "http://localhost:3000/api/ngrok-url" -Method GET -TimeoutSec 3
		if ($resp -and $resp.url -and $resp.url -ne "") { return $resp.url }
	} catch {}
	return $null
}

$ngrokUrl = $null
if ($env:NGROK_AUTHTOKEN -and $env:NGROK_AUTHTOKEN.Trim().Length -gt 0) {
	Write-Host "Waiting for ngrok tunnel..."
	$deadline = (Get-Date).AddSeconds(60)
	while ((Get-Date) -lt $deadline) {
		$ngrokUrl = Get-NgrokUrl
		if ($ngrokUrl) { break }
		Start-Sleep -Seconds 2
	}
	if ($ngrokUrl) {
		Write-Host "Ngrok tunnel: $ngrokUrl"
		Write-Host "Mobile URL: $ngrokUrl/mobile"
	} else {
		Write-Host "Ngrok not ready yet. You can also check logs: docker compose logs -f web" -ForegroundColor Yellow
	}
} else {
	Write-Host "NGROK_AUTHTOKEN not set in this shell. Ngrok will not start inside the container." -ForegroundColor Yellow
}
