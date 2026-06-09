$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$env:npm_config_cache = Join-Path $root ".cache\npm"

Push-Location (Join-Path $root "web")
try {
  npm.cmd run dev
} finally {
  Pop-Location
}
