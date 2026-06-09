$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$script = Join-Path $root "scripts\start-preview.ps1"
$powershell = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$startupDir = [Environment]::GetFolderPath("Startup")
$startupScript = Join-Path $startupDir "CRM SFA Preview.cmd"

$content = @"
@echo off
cd /d "$root"
start "" /min "$powershell" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "$script"
"@

Set-Content -Path $startupScript -Value $content -Encoding ASCII

Write-Host "Registered startup command:"
Write-Host $startupScript
Write-Host "It will start the CRM SFA local preview after Windows sign-in."
