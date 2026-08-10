# AI Native CRM for Smart Home Projects

This repository contains the MVP implementation for an AI-native CRM/SFA platform focused on smart home project sales.

## MVP Flow

The first usable loop is:

1. Exhibition QR scan creates a lead.
2. The system assigns the lead by customer location.
3. A sales manager records follow-up.
4. A project registration is created from a qualified lead.
5. Sales admin reviews duplicate risk using project name, project address, and contractor name.
6. Approved registrations become opportunities.
7. Opportunities can be converted into customers.
8. Rejected registrations become potential customers for the original manager to nurture.

## Local URLs

- Web app: `http://127.0.0.1:3000`
- API health: `http://127.0.0.1:8000/health`
- API docs: `http://127.0.0.1:8000/docs`

## Start

```powershell
.\scripts\start-dev-deps.cmd
.\scripts\migrate-db.cmd
.\scripts\start-api.cmd
.\scripts\start-web.cmd
```

Run the API and web commands in separate PowerShell windows.

For a one-command local preview with background API and web processes:

```powershell
.\scripts\start-preview.cmd
```

Logs are written under `.cache\preview-logs`. Stop the background preview with:

```powershell
.\scripts\stop-preview.cmd
```

To restore the preview automatically after Windows sign-in without administrator permission:

```powershell
.\scripts\register-preview-autostart.cmd
```

Disable that startup command with:

```powershell
.\scripts\unregister-preview-autostart.cmd
```

## Verify

```powershell
.\scripts\test-backend.cmd

cd web
$env:npm_config_cache="D:\projects\CRM SFA\.cache\npm"
npm.cmd run typecheck
npm.cmd run build
```

## Project Layout

- `spec/`: PRD, plan, API spec, data model, and task breakdown.
- `backend/`: FastAPI, SQLAlchemy, Alembic, and API tests.
- `web/`: Next.js CRM workbench.
- `infra/`: PostgreSQL and Redis Docker Compose.
- `scripts/`: Local setup, migration, and start scripts.

All project dependency caches are configured to stay under `D:\projects\CRM SFA\.cache` where possible.

## Versioning

Current version: `0.3.0`

- Release history: [`CHANGELOG.md`](CHANGELOG.md)
- Branch and release workflow: [`docs/version-management.md`](docs/version-management.md)
- Version source: [`VERSION`](VERSION)
