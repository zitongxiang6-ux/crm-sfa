param(
  [switch]$StopDeps
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$pidDir = Join-Path $root ".cache\preview-pids"
$docker = "C:\Program Files\Docker\Docker\resources\bin\docker.exe"
$compose = Join-Path $root "infra\docker-compose.yml"

function Stop-PreviewProcess {
  param([string]$Name)

  $pidPath = Join-Path $pidDir "$Name.pid"
  $expectedScript = Join-Path $root "scripts\start-$Name.ps1"
  if (-not (Test-Path $pidPath)) {
    Write-Host "No recorded $Name process."
    return
  }

  $processIdText = (Get-Content $pidPath -Raw).Trim()
  if ([string]::IsNullOrWhiteSpace($processIdText)) {
    Remove-Item -Force $pidPath
    return
  }

  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processIdText" -ErrorAction SilentlyContinue
  if ($null -eq $process) {
    Write-Host "$Name process is no longer running."
    Remove-Item -Force $pidPath
    return
  }

  $commandLine = if ($null -eq $process.CommandLine) { "" } else { $process.CommandLine.ToLowerInvariant() }
  if (-not $commandLine.Contains($expectedScript.ToLowerInvariant())) {
    Write-Warning "PID $processIdText no longer looks like this project's $Name process. Leaving it running."
    Remove-Item -Force $pidPath
    return
  }

  Write-Host "Stopping $Name process tree with PID $processIdText..."
  & taskkill.exe /PID $processIdText /T /F *> $null
  Remove-Item -Force $pidPath
}

Stop-PreviewProcess -Name "web"
Stop-PreviewProcess -Name "api"

if ($StopDeps) {
  if (-not (Test-Path $docker)) {
    throw "Docker CLI not found at $docker."
  }

  & $docker compose -f $compose down
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
}

Write-Host "Preview processes stopped."
