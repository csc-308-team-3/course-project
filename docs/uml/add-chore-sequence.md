# Add Chore Sequence Diagram

Related issue: #124

## Scope

This diagram describes submitting a valid Add Chore form, checking
authorization, saving the chore and its first assignment, and returning
the response to the frontend.

It documents the proposed Add Chore implementation in PRs #78 and #91.
It does not imply that those PRs have merged into main.

Preconditions:

- The user has signed in and the browser has a valid session cookie.
- Household information has loaded.
- The Add Chore page is open.

## Sequence diagram

```mermaid
sequenceDiagram
    actor User as Household member
    participant Page as AddChorePage.jsx
    participant API as services/chores.js
    participant HTTP as Express middleware and router
    participant Controller as choreController.js
    participant Validator as choreValidation.js
    participant Service as choreService.js
    participant DB as PostgreSQL

    User->>Page: Submit form / handleSubmit(event)
    Page->>Page: validateForm(form, household.members)

    alt Frontend validation fails
        Page->>Page: setErrors(validationErrors)
        Page-->>User: Show helpful validation messages
    else Frontend validation succeeds
        Page->>Page: setIsSubmitting(true)
        Page->>API: createChore(household.id, payload)
        API->>HTTP: POST /api/households/:householdId/chores<br/>JSON body and session cookie

        Note over HTTP,DB: Session middleware restores the session.<br/>attachAuthenticatedUser loads the user from PostgreSQL.
        HTTP->>DB: SELECT user by session.userId
        DB-->>HTTP: User identity and householdId

        HTTP->>HTTP: requireAuthenticatedUser()
        HTTP->>HTTP: requireValidHouseholdId()

        alt Missing authenticated user or invalid household ID
            HTTP-->>API: HTTP 401 or 400 with error
            API-->>Page: Throw Error(message)
            Page->>Page: setErrors() and setIsSubmitting(false)
            Page-->>User: Display error and preserve form values
        else Route checks pass
            HTTP->>Controller: createChore(request, response)
            Controller->>Validator: validateCreateChore(request.body)
            Validator-->>Controller: errors and normalized value

            alt Backend validation fails
                Controller-->>API: HTTP 400 with error and details
                API-->>Page: Throw Error(message)
                Page->>Page: setErrors() and setIsSubmitting(false)
                Page-->>User: Display validation errors
            else Backend validation succeeds
                Controller->>Service: createChore(userId, householdId, value)
                Service->>DB: getPool().connect()
                DB-->>Service: Transaction client
                Service->>DB: BEGIN
                Service->>DB: SELECT creator and assignee FOR UPDATE
                DB-->>Service: User membership records
                Service->>Service: Check creator and assignee household membership

                alt Membership checks pass and database writes succeed
                    Service->>DB: INSERT INTO chores
                    DB-->>Service: Insert completed
                    Service->>DB: INSERT INTO chore_instances
                    DB-->>Service: First assignment inserted

                    opt Recurring chore
                        Service->>DB: SELECT household members ORDER BY name, id
                        DB-->>Service: Household members
                        Service->>Service: Put selected assignee first
                        loop Each member in rotation order
                            Service->>DB: INSERT INTO chore_rotations<br/>position starts at 1
                            DB-->>Service: Rotation entry inserted
                        end
                    end

                    Service->>DB: COMMIT
                    DB-->>Service: Transaction committed
                    Service->>Service: client.release()
                    Service-->>Controller: Return chore and instance
                    Controller-->>API: HTTP 201 with chore and instance
                    API-->>Page: Resolve with response data
                    Page->>Page: getWeekStart(dueDate)
                    Page->>Page: navigate("/household", state)
                    Page-->>User: Return to household board
                else Membership rejection or database failure
                    Service->>DB: ROLLBACK
                    DB-->>Service: Transaction rolled back
                    Service->>Service: client.release()
                    Service-->>Controller: Throw service or database error
                    Controller-->>API: HTTP 400, 401, 403, or 500
                    API-->>Page: Throw Error(message)
                    Page->>Page: setErrors() and setIsSubmitting(false)
                    Page-->>User: Display error and preserve form values
                end
            end
        end
    end
```

## Participants and code mapping

| Participant                | Source file                                  | Relevant behavior                                        |
| -------------------------- | -------------------------------------------- | -------------------------------------------------------- |
| Add Chore page             | frontend/src/pages/AddChorePage.jsx          | handleSubmit, validateForm, submission state, navigation |
| Frontend API service       | frontend/src/services/chores.js              | createChore, getWeekStart                                |
| Express pipeline           | server/app.js                                | JSON parsing, session middleware, route mounting         |
| User attachment middleware | server/middleware/attachAuthenticatedUser.js | attachAuthenticatedUser                                  |
| Household router           | server/routes/householdRoutes.js             | POST /:householdId/chores                                |
| Route guards               | server/controllers/householdController.js    | requireAuthenticatedUser, requireValidHouseholdId        |
| Chore controller           | server/controllers/choreController.js        | createChore, HTTP response/error mapping                 |
| Request validator          | server/utils/choreValidation.js              | validateCreateChore                                      |
| Chore service              | server/services/choreService.js              | createChore, membership checks, transaction              |
| Database pool              | server/db.js                                 | getPool                                                  |

## Request data

The payload contains:

- title
- category
- instructions
- estimatedDuration: positive integer in minutes
- assigneeId
- dueDate: YYYY-MM-DD
- dueTime: HH:mm
- recurrenceFrequency: one-time, daily, weekly, or monthly
- recurrenceStartDate: null for one-time chores

For recurring chores, the first due date equals recurrenceStartDate.

## Important behavior

- Frontend validation improves feedback; backend validation enforces
  the API contract.
- An authenticated user must belong to the requested household.
- The assigned roommate must also belong to that household.
- The database transaction saves the definition, first assignment,
  and optional rotation together.
- The service releases the database client after success or failure.
- Future recurring instances are generated separately; this request
  creates only the first assignment.
- Successful navigation includes choreCreated and weekStart in route
  state. The household board's subsequent loading is outside this diagram.

## Diagram notation and simplifications

- Solid arrows show calls or requests.
- Dashed arrows show returns, HTTP responses, or user-visible results.
- Self-calls show behavior inside the same module.
- alt shows alternative outcomes.
- opt shows optional recurring-chore behavior.
- loop shows repeated rotation inserts.
- Express session handling, user attachment, and routing are grouped
  into one participant to keep the diagram readable.
- The diagram omits connection-acquisition failures and infrastructure
  errors in session/user-loading middleware.
- For missing sessions, user attachment skips its database lookup.

````

**3. Why this meets #124**

The successful flow starts at a **frontend component**, calls specific **backend modules/functions**, writes to the **database**, and returns a response to the frontend. It also distinguishes calls from responses and includes failure branches.

The transaction-failure section summarizes failures that may occur during membership checking or any of the database writes. It isn’t saying PostgreSQL predicts success before those writes happen.

**4. Check it before committing**

Open the file in VS Code and use **Markdown Preview**. If Mermaid doesn’t render there, GitHub’s file view can render it after you push. Verify that no diagram syntax error appears.

You can format/check just this document:

```powershell
npx.cmd prettier --write docs/uml/add-chore-sequence.md
npx.cmd prettier --check docs/uml/add-chore-sequence.md
````

Then review and commit:

```powershell
git add docs/uml/add-chore-sequence.md
git diff --staged
git commit -m "docs: diagram add chore request flow"
git push -u origin docs/124-add-chore-sequence
```

Open a **draft PR targeting `main`**, titled:

```text
docs: diagram add chore request flow
```

Use `Related to #124` initially, since the team still needs to review whether this diagram completes the team assignment. Log your actual time on #124.

**I checked the function names and flow, but haven’t rendered this Mermaid document.** The frontend API service currently uses the configured `VITE_API_URL`; the diagram shows the endpoint path without assuming a deployment hostname.
