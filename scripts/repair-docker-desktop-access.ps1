$ErrorActionPreference = "Stop"

# Run this script from an Administrator PowerShell window.
# It prepares Docker Desktop for Codex sandbox commands on this machine.

$sandboxUser = "$env:COMPUTERNAME\codexsandboxoffline"

function Test-IsAdministrator {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = [Security.Principal.WindowsPrincipal]::new($identity)
  return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-IsAdministrator)) {
  throw "Run this script from an Administrator PowerShell window."
}

Write-Host "Adding $sandboxUser to docker-users if needed..."
$dockerUsers = Get-LocalGroupMember -Group "docker-users" -ErrorAction Stop |
  ForEach-Object { $_.Name.ToLowerInvariant() }

if ($dockerUsers -notcontains $sandboxUser.ToLowerInvariant()) {
  Add-LocalGroupMember -Group "docker-users" -Member $sandboxUser
  Write-Host "Added $sandboxUser to docker-users."
} else {
  Write-Host "$sandboxUser is already in docker-users."
}

Write-Host "Enabling WSL and Virtual Machine Platform features..."
dism.exe /online /Enable-Feature /FeatureName:Microsoft-Windows-Subsystem-Linux /All /NoRestart
dism.exe /online /Enable-Feature /FeatureName:VirtualMachinePlatform /All /NoRestart

Write-Host "Ensuring Windows hypervisor launches automatically..."
bcdedit.exe /set hypervisorlaunchtype auto

Write-Host "Trying to start Docker Desktop Service..."
try {
  Start-Service -Name "com.docker.service" -ErrorAction Stop
  Write-Host "Docker Desktop Service started."
} catch {
  Write-Host "Docker Desktop Service could not be started now: $($_.Exception.Message)"
}

Write-Host ""
Write-Host "Done. If DISM or Docker reports that a restart is required, restart Windows, open Docker Desktop, then rerun scripts/start-dev-deps.ps1."
