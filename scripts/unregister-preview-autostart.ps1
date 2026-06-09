$ErrorActionPreference = "Stop"

$startupDir = [Environment]::GetFolderPath("Startup")
$startupScript = Join-Path $startupDir "CRM SFA Preview.cmd"

if (-not (Test-Path $startupScript)) {
  Write-Host "Startup command is not registered:"
  Write-Host $startupScript
  return
}

Remove-Item -Force $startupScript
Write-Host "Unregistered startup command:"
Write-Host $startupScript
