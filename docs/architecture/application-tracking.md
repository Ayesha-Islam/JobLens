# Application tracking

## Summary

JobLens keeps two independent user-to-job features:

- **Saved jobs** are bookmarks.
- **Job applications** track the application lifecycle.

Removing a saved job does not remove an application. Creating an application
does not require the job to be saved. Both features share the same `Job` record.

## Data model

`JobApplication` joins a `User` to a `Job` with a composite uniqueness constraint
on `(userId, jobId)`, so one user can track a job only once.

| Field | Type | Notes |
|---|---|---|
| `id` | `Int` | Auto-incrementing primary key |
| `userId` | `Int` | Owner; cascades on user delete |
| `jobId` | `String` | Tracked job; cascades on job delete |
| `status` | `ApplicationStatus` | Defaults to `APPLIED` |
| `appliedAt` | `DateTime` | Defaults to now; editable |
| `notes` | `String?` | Optional plain text |
| `createdAt` | `DateTime` | Creation timestamp |
| `updatedAt` | `DateTime` | Updated on every change |

Statuses:

```text
APPLIED -> SCREENING -> INTERVIEW -> OFFER
                     \-> REJECTED
                     \-> WITHDRAWN
```

Transitions are not enforced. Users can move in either direction and correct
mistakes. The API records whatever status the user selects.

Indexes support `(userId, status)` filtering and `(userId, updatedAt)` ordering.

## API

All routes require a valid backend JWT and scope every query to `req.user.id`.

| Method | Route | Behavior |
|---|---|---|
| `POST` | `/api/v1/applications` | Create from `jobId`; 404 if the job is missing, 409 if already tracked |
| `GET` | `/api/v1/applications` | List the user's applications with optional `status` and `search` |
| `GET` | `/api/v1/applications/check/:jobId` | Return `{ tracked, status }` |
| `PATCH` | `/api/v1/applications/:id` | Update `status`, `appliedAt`, and/or `notes` |
| `DELETE` | `/api/v1/applications/:id` | Delete an owned application |

Response objects include the full related `Job`, so the frontend can reuse the
same job card and job-detail modal used by Browse Jobs.

### Validation

- `status` must be a valid `ApplicationStatus`.
- `appliedAt` must parse as a valid date.
- `notes` is trimmed and capped at 10,000 characters.
- Empty updates return `400`.
- Another user's application returns `404`, never `403`, to avoid exposing
  whether the record exists.

## Frontend

Routes and components:

```text
frontend/app/(public)/applications/page.tsx
frontend/components/applications/ApplicationBoard.tsx
frontend/components/applications/ApplicationCard.tsx
frontend/components/applications/ApplicationDialog.tsx
frontend/components/applications/AddApplicationDialog.tsx
frontend/lib/applications.ts
```

The page provides:

- a **Saved** tab alongside **Applications**; `/saved-jobs` redirects to
  `/applications?tab=saved`;
- summary counts: total, in progress, offers, closed;
- status tabs with counts;
- search over role, company, and location;
- **Add application** dialog that searches jobs and creates a tracked record;
- status changes inline;
- edit dialog for status, applied date, and notes;
- delete confirmation;
- clicking an application card opens the existing `JobDetailModal`.

The application card shows the status badge and applied date. Application
notes render as plain text, never HTML.

Authentication is client-side: the page waits for NextAuth, redirects
unauthenticated users to `/login`, and uses `session.backendToken` for API calls.

## Relationship to the ingestion pipeline

Application tracking does not modify ingestion. Jobs are created and updated by
the scraper pipeline. If a job is removed, its applications cascade away. If a
job becomes inactive, existing applications remain visible.

## Tests

- `api/tests/unit/application.service.test.ts`
- `api/tests/unit/application.controller.test.ts`
- `api/tests/integration/applications.api.test.ts`
- `frontend/test/applications.test.ts`

The tests cover creation, duplicate handling, missing jobs, filtering, updates,
ownership isolation, deletion, authentication requirements, and status helpers.

## Limitations

- No reminders, notifications, or follow-up dates.
- No interview records, contacts, resume versions, or documents.
- No pagination on the application list; it loads all of a user's tracked jobs.
- Notes are capped in the API but have no database-level length constraint.
- No distributed rate limiting; the global in-process limiter applies.
