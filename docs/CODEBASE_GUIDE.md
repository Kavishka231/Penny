# Penny Codebase Guide

This guide describes the source-code reading order and the responsibility of each major module.

## Recommended reading order

1. `frontend/app.js` and `frontend/src/main.js` — browser entry point and dependency composition.
2. `frontend/src/core/api.js` and `frontend/src/core/state.js` — authenticated requests and shared UI state.
3. `frontend/src/core/theme.js`, `frontend/src/core/router.js`, and `frontend/src/components/ui.js` — cross-cutting browser behavior.
4. `frontend/src/features/authentication/authentication.js` — login, registration, logout, reset flow, and session restoration.
5. Feature modules under `frontend/src/features/` — each module owns its form handlers, rendering, and API calls.
6. `frontend/api-contract.js` — conversion from browser form values to API payloads.
7. `backend/src/app.js` and `backend/src/server.js` — HTTP composition versus process startup.
8. `backend/src/middleware/` and `backend/src/validation/` — authentication, CSRF, rate limits, and input validation.
9. `backend/src/routes/` — HTTP endpoints and ownership checks.
10. `backend/src/services/` and `backend/src/repositories/` — domain workflows and database access.
11. `backend/src/migrate.js`, `backend/migrations/`, and `database/schema.sql` — persistence evolution.
12. `backend/src/workers/recurringWorker.js` — recurring transaction background execution.
13. `backend/test/` and `frontend/*.test.js` — contract, security, domain, and browser coverage.

## Frontend architecture

### Entry and core

- `frontend/app.js` is intentionally a tiny browser entry point. It imports and starts the application.
- `frontend/src/main.js` composes feature modules and coordinates cross-feature refreshes. It does not render feature-specific markup.
- `frontend/src/core/api.js` owns JSON/FormData requests, cookies, CSRF headers, and the single shared session-refresh promise.
- `frontend/src/core/state.js` contains the small shared application state object. Feature modules read and update domain collections through it.
- `frontend/src/core/router.js` handles view activation and navigation button state.
- `frontend/src/core/theme.js` owns persisted dark/light theme selection.
- `frontend/src/components/ui.js` provides loading buttons, status messages, validation styling, and small form validators.

### Feature modules

- `features/authentication/authentication.js`: registration, login, logout, password-reset preparation/submission, shell visibility, and session restoration.
- `features/dashboard/dashboard.js`: dashboard analytics, metrics, alerts, and charts.
- `features/transactions/transactions.js`: transaction queries, filters, pagination, rendering, create/edit/delete, and request cancellation.
- `features/categories/categories.js`: category loading, option rendering, create/edit/delete, and category form state.
- `features/budgets/budgets.js`: budget creation and budget progress rendering.
- `features/recurring/recurring.js`: recurring transaction form, schedule editing, pause/resume/delete, and rendering.
- `features/imports/imports.js`: CSV import and transaction export.
- `features/profile/profile.js`: profile loading, preferences, timezone/date calculations, currency formatting, and profile updates.

Feature data flow is: DOM event → feature validation/payload conversion → `core/api.js` → backend route → state update → feature render. `main.js` supplies refresh callbacks when one domain change affects another domain's display.

## Backend architecture

- `backend/src/app.js` configures Express, security middleware, API routes, health checks, static files, and centralized error responses.
- `backend/src/server.js` validates runtime configuration, runs migrations, starts the HTTP server, and handles graceful shutdown.
- `backend/src/routes/` remains a lightweight modular-monolith route layer. Routes validate input, enforce authentication/ownership, execute their domain query, and return the existing API contract.
- `backend/src/services/passwordResetService.js`, `sessionService.js`, and `recurringService.js` contain reusable domain workflows.
- `backend/src/repositories/recurringRepository.js` encapsulates recurring queries and worker heartbeat persistence.
- `backend/src/middleware/` contains authentication/session and validation middleware.
- `backend/src/lib/` contains cohesive shared domain helpers for dates, cookies, categories, and ownership.
- `backend/src/workers/recurringWorker.js` is a separate process entry point. It runs migrations, processes bounded batches, retries temporary failures, records heartbeats, and shuts down gracefully.

The route files are intentionally not split into controllers when their current responsibilities are cohesive and each file remains below roughly 220 lines. Introducing empty controller wrappers would add indirection without improving the current application.

## Engineering principles used

- Single responsibility: features own their own DOM and API behavior.
- Dependency inversion: `main.js` injects API, state, formatting, navigation, and refresh callbacks into features.
- Explicit data flow: shared state is passed into factories instead of hidden module globals.
- DRY: request, loading, validation, theme, navigation, and session-refresh behavior is centralized.
- Secure rendering: user-controlled values continue to pass through `escapeHtml` before HTML insertion.
- Backward compatibility: existing HTML IDs, API paths, payload contracts, CSS classes, and database records are preserved.

## Large files reviewed

- `frontend/app.js`: reduced from 795 lines to 3 lines. All feature responsibilities were extracted.
- `backend/test/critical-flows.test.js`: 1,224 lines, retained as a cohesive integration-flow suite covering the full API surface.
- `backend/test/full-browser-flows.test.js`: 314 lines, retained as a cohesive end-to-end scenario suite.
- `backend/src/routes/auth.js`: 218 lines, retained because authentication, sessions, and password reset share security boundaries.
- `backend/src/validation/schemas.js`: 198 lines, retained as the central API schema catalog.
- `backend/src/routes/recurring.js`: 183 lines, retained as one cohesive recurring-transaction HTTP resource.
- `backend/src/routes/transactions.js`: 168 lines, retained as one cohesive transaction resource.

## Validation commands

```text
npm test
npm run test:browser
npm --prefix backend audit --omit=dev --audit-level=high
docker compose config --quiet
```

The browser suite requires the existing local API/test environment. Docker image rebuilding remains dependent on network access to the selected Node.js base image.
