# ChoreMate

[![CI Testing](https://github.com/csc-308-team-3/course-project/actions/workflows/ci-testing.yml/badge.svg?branch=main)](https://github.com/csc-308-team-3/course-project/actions/workflows/ci-testing.yml)
[![Deploy backend](https://github.com/csc-308-team-3/course-project/actions/workflows/main_chore-mate.yml/badge.svg?branch=main)](https://github.com/csc-308-team-3/course-project/actions/workflows/main_chore-mate.yml)
[![Deploy frontend](https://github.com/csc-308-team-3/course-project/actions/workflows/main_choremate-frontend.yml/badge.svg?branch=main)](https://github.com/csc-308-team-3/course-project/actions/workflows/main_choremate-frontend.yml)

## Live app

| Module      | URL                                                                                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend    | https://choremate-frontend-d0dqf9hffuhdd0dx.norwayeast-01.azurewebsites.net                                                                                                 |
| Backend API | https://chore-mate-c6eda8ctcdccesfa.norwayeast-01.azurewebsites.net (health check: [`/health`](https://chore-mate-c6eda8ctcdccesfa.norwayeast-01.azurewebsites.net/health)) |

## Product Vision

For roommates who want to divide household responsibilities between each person fairly,
**ChoreMate** is a roommate chore-management web app that organizes chores,
assigns them to roommates, and rotates assignments each week so that everyone shares the work.
Unlike keeping track of everyone's tasks through group chats, notes, or memory,
**ChoreMate** gives our users one clear, fair, and easy-to-view chore schedule.

## Documentation

- [Tech spec (requirements and design)](docs/tech-spec.pdf)
- [User stories](docs/user-stories.md) and [user personas](docs/user-personas.md)
- [Acceptance criteria (Gherkin)](docs/acceptance-criteria-spec.md) and [automated acceptance test plan](docs/automated-acceptance-test-plan.md)
- [Board of Shame design](docs/board-of-shame.md)
- [Contribution guidelines](conventions.md)
- [Figma storyboard](#figma-storyboard-link)

## Rules

Follow project conventions described in [Contribution Guidelines](conventions.md)

## Getting started

### Prerequisites

- Node.js 24 (the version CI and Azure use) and npm
- Access to the team's Supabase PostgreSQL development database
- Optional: a Google OAuth client ID if you want to test Google sign-in locally

### Install

The repository holds the Express backend (`server/`), the React and Vite frontend (`frontend/`), and the Cypress acceptance tests (`acceptance/`). Each has its own `package.json`.

```bash
npm install
npm --prefix frontend install
```

### Environment variables

Copy `.env.example` to `.env` in the repository root, and `frontend/.env.example` to `frontend/.env`. Both `.env` files are ignored by Git.

| Variable                | Where           | What it is for                                                          |
| ----------------------- | --------------- | ----------------------------------------------------------------------- |
| `DATABASE_URL`          | `.env`          | PostgreSQL connection string (Supabase in development and production)   |
| `DATABASE_SSL`          | `.env`          | `true` for Supabase, `false` for a local PostgreSQL                     |
| `PORT`                  | `.env`          | Backend port, `3000` locally                                            |
| `SESSION_SECRET`        | `.env`          | Long random string used to sign session cookies                         |
| `CLIENT_ORIGIN`         | `.env`          | Frontend origin allowed by CORS, `http://localhost:5173` locally        |
| `GOOGLE_CLIENT_ID`      | `.env`          | Google OAuth client ID used to verify Google sign-in (optional locally) |
| `VITE_API_URL`          | `frontend/.env` | Backend base URL the frontend calls, `http://localhost:3000` locally    |
| `VITE_GOOGLE_CLIENT_ID` | `frontend/.env` | Google OAuth client ID for the sign-in button (optional locally)        |

### Run locally

After the database is set up (see [Backend database setup](#backend-database-setup)), start the backend and frontend together:

```bash
npm run dev:all
```

The frontend runs at `http://localhost:5173` and the API at `http://localhost:3000`. To run them separately, use `npm run dev` for the backend and `npm --prefix frontend run dev` for the frontend.

## Testing

| What                                   | Command                                   | Notes                                                                                                                             |
| -------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Backend unit and integration tests     | `npm test`                                | Jest with pg-mem, no database needed                                                                                              |
| Backend coverage report                | `npm run test:coverage`                   | Covers every file in `server/`; writes `coverage/` (ignored by Git)                                                               |
| Frontend tests                         | `npm --prefix frontend test`              | Vitest and Testing Library                                                                                                        |
| Frontend coverage report               | `npm --prefix frontend run test:coverage` | Fails below 80% statements, branches, functions, or lines; see [Frontend test coverage](#frontend-test-coverage)                  |
| Acceptance tests (2 end-to-end, 2 API) | `npm --prefix acceptance test`            | Cypress against a local PostgreSQL and running servers; see the [setup steps](docs/automated-acceptance-test-plan.md#run-locally) |

## CI/CD and deployment

All three workflows live in `.github/workflows/`. Their badges are at the top of this README.

- **CI Testing** (`ci-testing.yml`) runs on every push to `main` and every pull request into `main`. Its `build` job installs dependencies, lints the backend and frontend, and builds the frontend. Its `test` job runs every backend test, then the frontend tests with the 80% coverage threshold. Its `acceptance` job starts PostgreSQL, sets up the schema, runs both servers, and runs the Cypress suite, uploading screenshots if a test fails.
- **Deploy backend** (`main_chore-mate.yml`) builds and deploys the Express API to the Azure Web App `chore-mate` on every push to `main`.
- **Deploy frontend** (`main_choremate-frontend.yml`) builds the Vite app with `VITE_API_URL` from the repository's Actions variables and deploys it to the Azure Web App `choremate-frontend` on every push to `main`.

Merging a pull request into `main` therefore runs CI and redeploys both apps. Production settings (`DATABASE_URL`, `SESSION_SECRET`, `CLIENT_ORIGIN`, `GOOGLE_CLIENT_ID`) are set in each Azure Web App's configuration, not in the repository. The deploy workflows sign in to Azure with client, tenant, and subscription IDs stored as GitHub Actions secrets.

## Code style: ESLint and Prettier

This project uses ESLint to check for code problems and Prettier to keep code formatting consistent. The frontend also uses oxlint.

Check the whole project for ESLint and Prettier issues (CI runs the same check):

```bash
npm run lint
npm --prefix frontend run lint
```

Format all files with Prettier:

```bash
npm run format
```

## Frontend test coverage

From the repository root, install the frontend dependencies and run coverage:

```bash
npm --prefix frontend ci
npm --prefix frontend run test:coverage
```

Coverage includes application JavaScript and JSX under `frontend/src`,
including files that no test imports. The command requires at least 80%
coverage for statements, branches, functions, and lines. CI runs the same
command. Open `frontend/coverage/index.html` for the per-file report.

## Backend database setup

ChoreMate's development PostgreSQL provider is **Supabase**. The Express backend uses the `pg` client and obtains its connection settings only from environment variables.

1. In Supabase, open the team's development project and select **Connect**. Copy a PostgreSQL connection string suitable for a Node.js application. Use the pooler connection string if your network cannot reach the direct database host.
2. Copy `.env.example` to `.env` in the repository root.
3. Set `DATABASE_URL` in `.env` to the connection string. Keep `DATABASE_SSL=true` for Supabase.
4. Set `SESSION_SECRET` to a long, random value. Set `CLIENT_ORIGIN` to the frontend URL (locally, `http://localhost:5173`).
5. Install backend dependencies with `npm install`.
6. Confirm the connection without starting the server:

   ```bash
   npm run db:check
   ```

7. Apply the team-approved schema SQL in Supabase's SQL Editor. This creates the application tables, password-hash column, and PostgreSQL-backed session table.

8. Start the backend:

   ```bash
   npm run dev
   ```

   Visit `http://localhost:3000/health`. A successful response includes `"database": "connected"`. If configuration is missing or invalid, startup exits with a controlled message and the health endpoint returns HTTP 503 when a previously running server loses database access.

The `.env` file is ignored by Git. Share development credentials only through the team's approved secret-sharing method, never in the repository, issues, or pull requests.

### Schema dependency

Apply the schema from issue [#1](https://github.com/csc-308-team-3/course-project/issues/1) in Supabase, then inspect its tables and relationships in Supabase's Table Editor. The backend connection check intentionally runs only `SELECT NOW()` so it remains independent of schema creation.

### Resetting the development schema

The reset query permanently deletes every ChoreMate application table and its data. Keep that query in Supabase's SQL Editor or team documentation, run it only against the development project, and then run the schema query immediately afterward. Never use it against production data.

### Authentication API

The backend provides these session-based endpoints:

- `POST /auth/register` with `name`, `email`, and `password`
- `POST /auth/login` with `email` and `password`
- `POST /auth/logout`
- `GET /auth/session`

Passwords are stored only as bcrypt hashes. The browser receives an HTTP-only session cookie after a successful registration or login.

### Create chore API

`POST /api/households/:householdId/chores`

Requires an authenticated household member. The assignee must belong
to the same household.

Example request:

```json
{
  "title": "Wash dishes",
  "category": "Kitchen",
  "instructions": "Wash and put away the dishes.",
  "estimatedDuration": 15,
  "completionPoints": 10,
  "assigneeId": "33333333-3333-3333-3333-333333333333",
  "dueDate": "2026-10-30",
  "dueTime": "18:30",
  "recurrenceFrequency": "one-time",
  "recurrenceStartDate": null
}
```

`estimatedDuration` is a positive integer measured in minutes.
`dueTime` uses 24-hour HH:mm format and is stored as a time without
a timezone.

Recurring chores use daily, weekly, or monthly frequency.
Their first due date must equal recurrenceStartDate.
The selected assignee receives rotation position 1.

A successful request returns HTTP 201 with `chore` and `instance`.

The database requires the base schema and the chore-recurrence
migration, which adds category and recurrence_start_date.

### Chore completion

Apply `server/migrations/chore-completion-points.sql` and
`server/migrations/chore-configurable-points.sql` to existing databases before
deploying the completion endpoint.

`PATCH /api/households/:householdId/chore-instances/:instanceId/completion`
accepts `{ "completed": true }` to complete a chore or
`{ "completed": false }` to undo completion. Only the assigned roommate can
make the change. A successful response returns the chore's current `status`.

Choose the award in Add Chore, or send `completionPoints` when creating a chore
through the API. The value defaults to 10 and accepts whole numbers from 10 through 100.
Completing an assignment earns the configured award. Undo reverses the amount
recorded for that assignment. The migrations preserve existing scores and
previously completed chores.

### Profile awards

`GET /api/profile/me` and `PATCH /api/profile/me` return `profile.awards`
for the signed-in user. Each award includes an ID, name, description, and
unlock status. Chore milestones also include current and target counts.

Profile displays both earned and locked awards. Completion awards use the
user's current household chores, with Monday–Sunday UTC weeks for Full Week.
Roommate uses current or recorded household membership. Swap awards use
accepted and declined requests the user received. Awards are recalculated
from the available activity, so undoing a completion can relock an award.

### Chore history and statistics API

Both endpoints require an authenticated household member.

- `GET /api/households/:householdId/chores/:choreId/history`
  - Returns completed instances, newest first.
  - Supports `limit` (1–100, default 50) and `offset` (default 0).
  - Each entry includes `memberId`, `memberName`, and `completedAt`.
- `GET /api/households/:householdId/chore-statistics?month=YYYY-MM`
  - Counts completions using UTC calendar-month boundaries.
  - Includes current household members with zero completions.
  - Excludes departed members from monthly member statistics.

Chores are completed through the chore completion endpoint above, which also
awards points. History reads `chore_instances.completed_at`, so undoing a
completion removes it from history. Legacy completed records without
timestamps are excluded, and deleting a chore deletes its history.

### History/statistics testing

Run backend tests:

    npm test

Run frontend tests:

    npm --prefix frontend test

Backend coverage includes household authorization, completion history,
repeat completion, monthly aggregation, UTC boundaries, and pagination.

Frontend coverage includes summaries, empty/error states, retry,
history pagination, household changes, and obsolete request handling.

These tests use pg-mem and simulated HTTP responses. They do not
replace live PostgreSQL or real session-cookie integration testing.

See [automated acceptance tests](docs/automated-acceptance-test-plan.md#run-locally) for the Cypress suite and local PostgreSQL setup.

## Figma Storyboard Link

https://www.figma.com/proto/U7m0HnNWwKcZakiTlvs2xr/Wireframe-Example?node-id=0-1&t=qmyFBSCaSR7sL4gN-1
