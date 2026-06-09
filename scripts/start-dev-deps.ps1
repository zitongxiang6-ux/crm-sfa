$ErrorActionPreference = "Stop"

$docker = "C:\Program Files\Docker\Docker\resources\bin\docker.exe"
$compose = "infra/docker-compose.yml"

if (-not (Test-Path $docker)) {
  throw "Docker CLI not found at $docker. Install and start Docker Desktop first."
}

& $docker compose -f $compose up -d
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $docker compose -f $compose ps
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}
