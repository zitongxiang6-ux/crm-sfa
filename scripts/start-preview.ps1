param(
  [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$docker = "C:\Program Files\Docker\Docker\resources\bin\docker.exe"
$dockerDesktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
$compose = Join-Path $root "infra\docker-compose.yml"
$logDir = Join-Path $root ".cache\preview-logs"
$pidDir = Join-Path $root ".cache\preview-pids"
$powershell = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"

New-Item -ItemType Directory -Force -Path $logDir | Out-Null
New-Item -ItemType Directory -Force -Path $pidDir | Out-Null

function Test-ListeningPort {
  param([int]$Port)

  $connection = Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  return $null -ne $connection
}

function Wait-ListeningPort {
  param(
    [int]$Port,
    [string]$Name,
    [int]$Attempts = 60
  )

  for ($i = 1; $i -le $Attempts; $i++) {
    if (Test-ListeningPort -Port $Port) {
      Write-Host "$Name is listening on 127.0.0.1:$Port"
      return
    }

    Start-Sleep -Seconds 1
  }

  Write-Warning "$Name did not start listening on 127.0.0.1:$Port within $Attempts seconds. Check logs in $logDir."
}

function Test-DockerReady {
  $previousErrorActionPreference = $ErrorActionPreference
  $previousNativePreference = $null
  $hasNativePreference = Test-Path Variable:\PSNativeCommandUseErrorActionPreference

  if ($hasNativePreference) {
    $previousNativePreference = $PSNativeCommandUseErrorActionPreference
    $global:PSNativeCommandUseErrorActionPreference = $false
  }

  try {
    $ErrorActionPreference = "Continue"
    & $docker info *> $null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
    if ($hasNativePreference) {
      $global:PSNativeCommandUseErrorActionPreference = $previousNativePreference
    }
  }
}

function Wait-DockerReady {
  if (-not (Test-Path $docker)) {
    throw "Docker CLI not found at $docker. Install Docker Desktop first."
  }

  if (Test-DockerReady) {
    return
  }

  if (Test-Path $dockerDesktop) {
    Write-Host "Starting Docker Desktop..."
    Start-Process -FilePath $dockerDesktop -WindowStyle Hidden | Out-Null
  }

  for ($i = 1; $i -le 90; $i++) {
    Start-Sleep -Seconds 2
    if (Test-DockerReady) {
      return
    }
  }

  throw "Docker Desktop did not become ready. Open Docker Desktop once and try again."
}

function Wait-ContainerHealthy {
  param(
    [string]$ContainerName,
    [int]$Attempts = 60
  )

  for ($i = 1; $i -le $Attempts; $i++) {
    $status = & $docker inspect --format "{{.State.Health.Status}}" $ContainerName 2>$null
    if ($LASTEXITCODE -eq 0 -and $status -eq "healthy") {
      Write-Host "$ContainerName is healthy"
      return
    }

    Start-Sleep -Seconds 2
  }

  throw "$ContainerName did not become healthy."
}

function Start-PreviewProcess {
  param(
    [string]$Name,
    [string]$ScriptPath,
    [int]$Port
  )

  if (Test-ListeningPort -Port $Port) {
    Write-Host "$Name is already running on 127.0.0.1:$Port"
    return
  }

  $outLog = Join-Path $logDir "$Name.out.log"
  $errLog = Join-Path $logDir "$Name.err.log"
  $pidPath = Join-Path $pidDir "$Name.pid"
  $arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$ScriptPath`""

  Write-Host "Starting $Name..."
  $process = Start-Process `
    -FilePath $powershell `
    -ArgumentList $arguments `
    -WorkingDirectory $root `
    -WindowStyle Hidden `
    -RedirectStandardOutput $outLog `
    -RedirectStandardError $errLog `
    -PassThru

  Set-Content -Path $pidPath -Value $process.Id
}

Push-Location $root
try {
  Wait-DockerReady

  Write-Host "Starting PostgreSQL and Redis..."
  & $docker compose -f $compose up -d
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }

  Wait-ContainerHealthy -ContainerName "crm-sfa-postgres"
  Wait-ContainerHealthy -ContainerName "crm-sfa-redis"

  Write-Host "Applying database migrations..."
  & (Join-Path $root "scripts\migrate-db.ps1")
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }

  Start-PreviewProcess -Name "api" -ScriptPath (Join-Path $root "scripts\start-api.ps1") -Port 8000
  Start-PreviewProcess -Name "web" -ScriptPath (Join-Path $root "scripts\start-web.ps1") -Port 3000

  Wait-ListeningPort -Name "API" -Port 8000
  Wait-ListeningPort -Name "Web" -Port 3000

  Write-Host ""
  Write-Host "Preview is ready:"
  Write-Host "  Web: http://127.0.0.1:3000"
  Write-Host "  API: http://127.0.0.1:8000/docs"
  Write-Host "  Logs: $logDir"

  if ($OpenBrowser) {
    Start-Process "http://127.0.0.1:3000" | Out-Null
  }
} finally {
  Pop-Location
}
