# Version Management

## Branches

- `main`: stable, verified releases only.
- `codex/feature-name`: feature development.
- `codex/fix-name`: bug fixes.

Create a branch before starting new work:

```powershell
git switch main
git pull --ff-only
git switch -c codex/feature-name
```

## Commits

Keep each commit focused and use an imperative summary:

```text
Add customer lifecycle view
Fix project review state handling
Update local preview startup
```

Before committing, run:

```powershell
.\scripts\test-backend.cmd
cd web
npm.cmd run typecheck
npm.cmd run build
```

## Releases

Versions follow `MAJOR.MINOR.PATCH`:

- `MAJOR`: incompatible architecture or API change.
- `MINOR`: backward-compatible feature release.
- `PATCH`: backward-compatible bug fix.

Update `VERSION` and `CHANGELOG.md`, commit the release, then tag it:

```powershell
git tag -a v0.2.0 -m "CRM SFA v0.2.0"
git push origin main
git push origin v0.2.0
```

Do not commit `.env`, local caches, build output, Office lock files, or credentials.
