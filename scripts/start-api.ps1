$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$env:UV_CACHE_DIR = Join-Path $root ".cache\uv"
$env:UV_PYTHON_INSTALL_DIR = Join-Path $root ".cache\uv-python"

Push-Location (Join-Path $root "backend")
try {
  uv run uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
} finally {
  Pop-Location
}
