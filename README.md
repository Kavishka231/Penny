Penny


Penny is a full-stack personal finance management platform that helps users manage their income, expenses, budgets, and transactions in one place.

Features
•	Secure authentication using HttpOnly, SameSite cookies, per-session CSRF tokens, and user-specific data isolation.
•	Track income and expenses with transaction search, categories, and CSV export.
•	Edit transactions and filter them by amount, date, type, and category.
•	Use default categories or create custom categories stored in PostgreSQL.
•	Set monthly budgets for different categories and track remaining balances and overspending.
•	Receive alerts when monthly spending exceeds a saved budget.
•	Manage profile details, including name, email, password, contact information, and user settings.
•	Reset forgotten passwords using a password-reset flow with local development token support.
•	View financial analytics, including cash flow, category spending, budget progress, top merchants, and six-month trends using Chart.js.
•	Import bank statements from CSV files to add multiple transactions.
•	Add transactions manually to maintain accurate financial records.


Technology Stack

•	Backend: Node.js, Express.js
•	Database: PostgreSQL
•	Frontend: HTML, CSS, JavaScript
•	Charts: Chart.js
•	Authentication: JWT stored in an HttpOnly, SameSite session cookie
•	Infrastructure: Docker, Docker Compose

Production Setup

1.	Copy the production environment template and configure the required values. Keep the file outside source control:
cp .env.production.example .env
2.	Install the current AWS RDS CA bundle on the Docker host and set RDS_CA_BUNDLE_PATH to its absolute path.
3.	Set DATABASE_URL to the RDS PostgreSQL endpoint and set PENNY_IMAGE to the immutable tag or digest published by CI.
4.	Configure a trusted load balancer or reverse proxy to handle HTTPS and forward X-Forwarded-Proto.
5.	Start the independently scalable API and recurring worker:
docker compose --env-file .env -f docker-compose.production.yml up -d

The API automatically applies pending database migrations from backend/migrations/ before accepting requests. Each migration is checksum-verified to detect unexpected changes to previously applied migrations.
Migrations can also be applied manually by running npm run migrate from the backend/ directory.
Use automated RDS backups and snapshots with a tested restore procedure. The production Compose configuration does not run PostgreSQL locally.
The production Compose configuration requires the database URL, a verified RDS CA bundle, a JWT secret, the public application URL, trusted origins, and SMTP settings. The production API also serves the frontend from the same application image.
DATABASE_POOL_MAX is applied per API or worker container, so size it against the RDS connection limit and the maximum number of replicas.
Authenticated sessions use a 15-minute access cookie and a database-backed refresh credential that rotates during use and has a fixed 14-day lifetime. Logging out or resetting a password immediately revokes server-side sessions. Refresh credentials are stored as SHA-256 hashes rather than plaintext values.

CSV Import Format

Penny supports importing transaction records from CSV files with the following columns:
•	date or Date
•	merchant, description, or Description
•	amount or Amount
•	type (optional)
Negative amounts are treated as expenses. Positive amounts default to income unless a transaction type is specified in the type column.

API Overview

Authentication
•	POST /api/auth/register
•	POST /api/auth/login
•	POST /api/auth/logout
•	POST /api/auth/forgot-password
•	POST /api/auth/reset-password

Categories
•	GET /api/categories
•	POST /api/categories

Transactions
•	GET /api/transactions
•	POST /api/transactions
•	PATCH /api/transactions/:id (PUT is also supported for compatibility)
•	DELETE /api/transactions/:id

Budgets
•	GET /api/budgets
•	POST /api/

Analytics
•	GET /api/analytics/summary
•	GET /api/analytics/category-spend
•	GET /api/analytics/trends
•	GET /api/analytics/budget-progress
•	GET /api/analytics/top-merchants

Imports and Reports
•	POST /api/imports/csv
•	GET /api/reports/transactions.csv

Alerts and Profile
•	GET /api/alerts
•	GET /api/profile
•	PATCH /api/profile (PUT is also supported for compatibility)

Project Structure

backend/             Express API and route modules
backend/migrations/  Ordered production database migrations
database/schema.sql  In-memory test database bootstrap snapshot
frontend/            Static HTML, CSS and JavaScript app
docker-compose.yml   Local API, worker, and PostgreSQL services
docker-compose.production.yml  Production API and worker with external PostgreSQL
scripts/             Operational backup tooling

## Runtime and Worker Architecture

Penny targets Node.js 24 LTS. The API applies checksum-verified migrations before
opening port 3000. Recurring transactions run in the separate `worker` Compose
service, not during login. The worker polls due schedules using a configurable
`RECURRING_WORKER_INTERVAL_MS` interval, advances schedules transactionally, and
records a database heartbeat in `worker_heartbeats`.

Local development:

```bash
npm test
npm run test:browser
docker compose up --build
```

Production must set `NODE_ENV=production`, `PASSWORD_RESET_EXPOSE_TOKEN=false`,
a trusted HTTPS `APP_BASE_URL`, SMTP credentials, a unique JWT secret, and an
external `DATABASE_URL`. TLS certificate verification is mandatory for
`DATABASE_URL`; mount the AWS RDS CA bundle named by `RDS_CA_BUNDLE_PATH`.
Start the API and worker together:

```bash
docker compose --env-file .env -f docker-compose.production.yml up -d
```

The API image has a Docker health check and both processes handle SIGTERM before
the 15-second Compose shutdown deadline. The worker health check is disabled
because it does not expose HTTP; its database heartbeat is included in
`/api/health` when available.
