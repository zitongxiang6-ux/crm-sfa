# Changelog

All notable changes to this project are documented here. Versions follow Semantic Versioning.

## [0.3.0] - 2026-08-10

### Added

- Mandatory system login with session-scoped access tokens and protected business APIs.
- Default `admin` system administrator account with full menu permissions.
- Employee management with account provisioning, department assignment, multiple roles, and account status.
- Role management with menu-level frontend and backend permission enforcement.
- Department management with parent departments, managers, and status maintenance.

### Changed

- Passwords are stored with PBKDF2-SHA256 hashes and legacy plaintext passwords upgrade on login.
- System settings and wide tables now remain within the mobile viewport.
- Historical database migrations tolerate schemas initialized from the consolidated baseline.

## [0.2.0] - 2026-08-10

### Added

- Exhibition lifecycle status management and database migrations.
- Lead source tracking, follow-up records, project registration forms, editing, deletion, and reporting workflows.
- Opportunity-to-customer conversion forms and customer lifecycle history.
- Customer editing, reassignment, and system identity management.
- AI natural-language querying for leads and customers.
- Collapsible AI assistant panel and unified B2B table layouts with filtering and pagination.

### Changed

- Project review now supports only pending, approved, and rejected states.
- Home dashboard counters now use live list data.
- Local preview scripts manage the API, web app, database migrations, and logs.

## [0.1.0] - 2026-06-05

### Added

- Initial CRM/SFA MVP with exhibition leads, project registration, opportunities, and customers.
