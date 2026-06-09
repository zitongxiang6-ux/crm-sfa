$ErrorActionPreference = "Stop"

$docker = "C:\Program Files\Docker\Docker\resources\bin\docker.exe"
$compose = "infra/docker-compose.yml"

if (-not (Test-Path $docker)) {
  throw "Docker CLI not found at $docker. Install Docker Desktop first."
}

& $docker compose -f $compose down
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}
