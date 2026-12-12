# Automated acceptance tests

[Issue #118](https://github.com/csc-308-team-3/course-project/issues/118) requires one automated UI test and two direct API tests, a GET and a POST. This suite uses Cypress against the running ChoreMate app and a dedicated PostgreSQL database.

## Class examples

- The Cucumber example describes the user-visible behavior, then uses SuperTest to request the API and assert the status and returned records. ChoreMate's GET test checks the exact set of assignments for the selected week. [Class feature](https://github.com/cpzielke/csc308-expressjs-with-mongoose/blob/api-testing/features/searching-users.feature) · [Class step definitions](https://github.com/cpzielke/csc308-expressjs-with-mongoose/blob/api-testing/features/support/steps.js)
- The Cypress API example uses `cy.request()` to assert HTTP responses, including a successful POST that returns an ID. The ChoreMate POST case reads that instance back to verify persistence. [Class API example](https://github.com/cpzielke/csc308-react-assignment-with-BE/blob/e2e-testing/cypress/e2e/api-testing.js)
- The Cypress UI example aliases a real form request and checks the rendered result. Each ChoreMate case sets up its own data and runs as a single test. Cypress carries the HTTP-only session cookie from registration to subsequent requests and browser navigation. [Class browser example](https://github.com/cpzielke/csc308-react-assignment-with-BE/blob/e2e-testing/cypress/e2e/e2e-testing.js) · [Cypress API testing](https://docs.cypress.io/app/write-tests/api-testing)

## Scenarios

| Test | Given                                                                                          | When                                               | Then                                                                                                         |
| ---- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| UI   | A household with an invite code and a current chore, plus a signed-in user without a household | The user enters the code and submits the join form | Joining returns 200, the correct board and chore appear, and both remain visible after reload                |
| UI   | A signed-in roommate with a chore assigned to them                                             | The roommate marks it complete and then undoes it  | Both updates return 200, and the chore details page shows the saved state after each reload                  |
| GET  | A member with one chore in the selected week and one due the next Monday                       | The client requests the weekly board               | The API returns 200 and shows only the in-range chore under its assignee                                     |
| POST | A member with a valid one-time chore payload                                                   | The client posts to the chore creation endpoint    | The API returns 201 and a subsequent request for the new instance confirms the title, assignee, and due date |

The invite-code test follows the valid join scenario in the [project acceptance criteria](acceptance-criteria-spec.md).

## Run locally

Install the dependencies from the repository root.

```bash
npm ci
npm --prefix frontend ci
npm --prefix acceptance ci
npm --prefix acceptance exec -- cypress install
```

Create an empty local PostgreSQL database named `choremate_acceptance`. This example starts a disposable container on port 55432.

```bash
docker run --rm --name choremate-acceptance-db -e POSTGRES_PASSWORD=acceptance -e POSTGRES_DB=choremate_acceptance -p 127.0.0.1:55432:5432 postgres:17
```

Once PostgreSQL is ready, configure the app for that database, bootstrap it once, and start both servers.

```bash
export DATABASE_URL=postgresql://postgres:acceptance@127.0.0.1:55432/choremate_acceptance
export DATABASE_SSL=false SESSION_SECRET=local-acceptance-session NODE_ENV=development
export PORT=3000 CLIENT_ORIGIN=http://localhost:5173 VITE_API_URL=http://localhost:3000
npm --prefix acceptance run db:setup
npm run dev:all
```

With Express running on port 3000 and Vite on port 5173, open a second terminal at the repository root.

```bash
npm --prefix acceptance test -- --browser chrome
```

Use `npm --prefix acceptance run test:open` for an interactive run. In PowerShell, set variables with `$env:NAME = 'value'` and use `npm.cmd` if script execution is disabled. If an Electron-based terminal sets `ELECTRON_RUN_AS_NODE`, clear it before running Cypress. The suite creates fresh records on each run. Stop the dev servers and disposable database when finished.

The acceptance job in [CI Testing](../.github/workflows/ci-testing.yml) provisions PostgreSQL, bootstraps the schema, starts both servers, and uploads screenshots if a spec fails.
