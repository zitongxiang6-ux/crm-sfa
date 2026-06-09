# Development Environment

## Current Status

- Docker Desktop is installed and running.
- Docker data has been moved to `D:\DockerDesktopWSL`.
- PostgreSQL and Redis are configured in `infra/docker-compose.yml`.
- Backend dependencies are installed in `D:\projects\CRM SFA\backend\.venv`.
- `uv` cache is configured for project commands at `D:\projects\CRM SFA\.cache\uv`.
- `uv` managed Python for this project is at `D:\projects\CRM SFA\.cache\uv-python`.
- npm cache for this project is at `D:\projects\CRM SFA\.cache\npm`.
- Frontend dependencies are installed in `D:\projects\CRM SFA\web\node_modules`.

## Start Local Dependencies

After Docker Desktop is running:

```powershell
.\scripts\start-dev-deps.cmd
```

Check status:

```powershell
& "C:\Program Files\Docker\Docker\resources\bin\docker.exe" compose -f infra/docker-compose.yml ps
```

Stop dependencies:

```powershell
.\scripts\stop-dev-deps.cmd
```

## Database Migration

```powershell
.\scripts\migrate-db.cmd
```

## Start The App

Open one PowerShell window for the API:

```powershell
.\scripts\start-api.cmd
```

Open another PowerShell window for the web app:

```powershell
.\scripts\start-web.cmd
```

Then visit:

- Web: `http://127.0.0.1:3000`
- API health: `http://127.0.0.1:8000/health`
- API docs: `http://127.0.0.1:8000/docs`

## Checks

Backend:

```powershell
.\scripts\test-backend.cmd
```

Frontend:

```powershell
cd web
$env:npm_config_cache="D:\projects\CRM SFA\.cache\npm"
npm.cmd run typecheck
npm.cmd run build
```

## Ports

| Service | Port |
| --- | --- |
| Web | 3000 |
| API | 8000 |
| PostgreSQL | 5432 |
| Redis | 6379 |

## Notes

- Install future project tools and dependency caches on D drive where possible.
- Use `npm.cmd` in PowerShell if `npm` is blocked by script execution policy.
- Use the `.cmd` wrappers in `scripts/` if PowerShell blocks `.ps1` scripts.
- If `docker` is not found in the current terminal, use the full path shown above or restart the terminal.
- If Docker Desktop asks to finish setup, accept the prompt and wait until Docker reports that it is running.
- Codex runs commands as the local sandbox user `codexsandboxoffline`. If Docker CLI says `permission denied` for `npipe:////./pipe/dockerDesktopLinuxEngine`, run `scripts/repair-docker-desktop-access.ps1` from an Administrator PowerShell window, restart Windows if prompted, then start Docker Desktop again.
- If Docker Desktop logs mention `hasNoVirtualization` or `backend is not running`, make sure WSL and Virtual Machine Platform are enabled and hardware virtualization is enabled in BIOS/UEFI.
