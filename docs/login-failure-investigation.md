# Intermittent first-login failure (#177)

## Current finding

The login page already resets submitting state after failure and supports a
manual retry. The shared request helper previously passed the browser's raw
`TypeError` message to the page. It now supplies an actionable connection/retry
message. HTTP error responses, including invalid credentials, keep their server
messages. There is no automatic replay of login requests.

Regression tests exercise the real login page, auth service, and request helper
with a first rejected fetch and a successful second request, for password and
Google API sign-in. Google SDK UI is simulated. These tests reproduce the
reported symptom, not its production trigger.

## Production diagnosis remains open

No failing production trace, Azure request/startup logs, or configuration access
was available during this implementation. A network failure, CORS rejection,
proxy failure, and service startup can all leave fetch without a usable response;
the browser error alone does not distinguish them. No server, deployment, or
Always On configuration is changed by this patch.

Do not close #177 solely because these local tests pass. The first-attempt
production failure has not been attributed or verified fixed.

## Evidence to collect with a test account

1. After an idle period or deployment, open browser DevTools Network and enable
   Preserve log before loading the app. Record timestamp (with timezone), browser,
   frontend origin, and whether password or Google sign-in was used.
2. Submit once, then manually retry. Record status, timing, and browser errors for
   `GET /auth/session`, `OPTIONS /auth/login`, and both `POST /auth/login` requests.
   For Google API login, also inspect `OPTIONS /auth/google` and `POST /auth/google`.
3. Ask a teammate with Azure access to correlate that timestamp with App Service
   requests, startup logs, PostgreSQL connection errors, and session-store errors.
   Establish whether the failed request reached Express before changing settings.
4. Fix the demonstrated cause, repeat the original conditions, and confirm a
   valid first attempt succeeds. Also verify invalid credentials and unavailable
   service/manual recovery behavior.

Never post passwords, Google credentials, cookies, session IDs, or tokens.
HAR exports often include these values; sanitize them before sharing. Record
timing/status metadata rather than request payloads whenever possible.
