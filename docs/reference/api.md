# REST API Reference

## Base URL

```text
http://localhost:3001/api/v1
```

All request and response bodies use JSON unless stated otherwise.

## Response envelopes

Successful responses use:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "timestamp": "2026-07-25T12:00:00.000Z"
  }
}
```

`meta` is included only by endpoints that add metadata.

Errors use a string message:

```json
{
  "success": false,
  "error": "Job not found"
}
```

## Authentication

Protected endpoints expect the backend token returned by `POST /auth/login`:

```http
Authorization: Bearer <backend-jwt>
```

The frontend stores this token inside its NextAuth JWT session. NextAuth session and logout routes belong to the Next.js application and are not Express API endpoints.

## Health

### `GET /health`

Authentication: not required.

The endpoint is also available without the `/api/v1` prefix at `/health`.

```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2026-07-25T12:00:00.000Z",
    "uptime": 3600,
    "database": {
      "status": "connected"
    },
    "cache": {
      "status": "connected"
    }
  }
}
```

When either dependency check fails, `GET /health` returns HTTP `503` with
`success: false` and the same `data` envelope (`status: "unhealthy"`).

Related component checks:

| Method | Path | Authentication |
| --- | --- | --- |
| `GET` | `/health/db` | None |
| `GET` | `/health/redis` | None |

## Jobs

### `GET /jobs`

Authentication: not required.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | integer | `1` | Page number. |
| `limit` | integer | `20` | Results per page. |
| `search` | string | — | Case-insensitive match against position, company, location, or description. |
| `company` | string | — | Case-insensitive company filter. |
| `location` | string | — | Case-insensitive location filter. |
| `type` | enum | — | `FULL_TIME`, `PART_TIME`, `CONTRACT`, `INTERNSHIP`, `FREELANCE`, or `UNKNOWN`. `ALL` disables the filter. |
| `source` | string | — | Exact source name. |
| `sortBy` | enum | `recent` | `recent`, `oldest`, or `salary`. |

List responses include at most the first 400 characters of `description`.
Fetch `GET /jobs/:id` for the full description.

Example:

```http
GET /api/v1/jobs?page=1&limit=20&search=typescript&sortBy=recent
```

```json
{
  "success": true,
  "data": {
    "data": [
      {
        "id": "job-uuid",
        "company": "Example",
        "position": "Backend Engineer",
        "location": "Remote",
        "source": "RemoteOK"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  },
  "meta": {
    "timestamp": "2026-07-25T12:00:00.000Z"
  }
}
```

### `GET /jobs/search`

Authentication: not required.

| Parameter | Required | Description |
| --- | --- | --- |
| `q` | Yes | Search term. |
| `page` | No | Page number; defaults to `1`. |
| `limit` | No | Results per page; defaults to `20`. |

This route is a convenience search endpoint. The main `/jobs` endpoint also accepts the broader filter set through `search`.

### `GET /jobs/:id`

Authentication: not required.

`id` is the Job UUID. A missing job returns `404`.

## Authentication

### `POST /auth/register`

Authentication: not required.

```json
{
  "name": "Ayesha Islam",
  "email": "ayesha@example.com",
  "password": "at-least-eight-characters"
}
```

Returns `201` with `{ success: true, message }`. Registration does not return a
token or create a session.

Possible errors:

- `400` for missing/invalid fields;
- `409` when the email already exists.

### `POST /auth/login`

Authentication: not required.

```json
{
  "email": "ayesha@example.com",
  "password": "the-user-password"
}
```

```json
{
  "success": true,
  "token": "backend-jwt",
  "data": {
    "id": 1,
    "email": "ayesha@example.com",
    "name": "Ayesha Islam"
  }
}
```

The backend JWT is long-lived (`expiresIn: "60d"`). It remains valid until it expires or the user changes their password, which increments `tokenVersion` and invalidates all previously issued tokens.

### `GET /auth/me`

Authentication: required.

Returns the public profile for the authenticated backend user.

### `PATCH /auth/me`

Authentication: required.

```json
{
  "name": "Ayesha Islam"
}
```

Updates the display name. Trimmed and collapsed to single spaces; must be
2–80 characters. Returns the updated public user.

### `DELETE /auth/me`

Authentication: required.

```json
{
  "password": "current-password"
}
```

Deletes the account and cascades saved jobs and applications. Returns `400` when
the password is wrong.

### `POST /auth/change-password`

Authentication: required.

```json
{
  "currentPassword": "old-password",
  "newPassword": "new-password"
}
```

Requires a current password match, at least 8 characters, and a value different
from the current password. Increments the user's `tokenVersion`, which
invalidates every previously issued backend JWT.

### `POST /auth/forgot-password`

Authentication: not required.

```json
{
  "email": "ayesha@example.com"
}
```

Returns a generic `200` message whether or not an account exists. When the
account is verified, a 15-minute password reset link is emailed.

### `POST /auth/reset-password`

Authentication: not required.

```json
{
  "token": "reset-token-from-email",
  "password": "new-password",
  "logoutAllSessions": true
}
```

`logoutAllSessions` defaults to `true`: a successful reset increments
`tokenVersion`, which revokes every previously issued backend JWT. Pass `false`
to keep existing sessions signed in; the newly issued session works either way.
Returns a short-lived `ticket` that the frontend exchanges for a session.
Invalid or expired reset tokens return `400`.

### `GET /auth/verify-email?token=...`

Authentication: not required.

Verifies the email address and returns a short-lived `ticket` (valid for two
minutes). Invalid, expired, or already-used links return `400`.

### `POST /auth/exchange-ticket`

Authentication: not required.

```json
{
  "ticket": "ticket-from-verification-or-reset"
}
```

Exchanges a single-use ticket for a backend JWT and public user fields. Invalid
or expired tickets return `401`.

## Saved jobs

Saved jobs are bookmarks. The browser UI now exposes them inside
`/applications?tab=saved`; `/saved-jobs` redirects there. The API routes are
unchanged.

All saved-job endpoints require a valid backend JWT.

### `POST /saved-jobs`

```json
{
  "jobId": "job-uuid"
}
```

Returns `201` with the SavedJob record and its related Job.

Possible errors:

- `404` when the Job does not exist;
- `409` when the user already saved the Job.

### `GET /saved-jobs`

Returns SavedJob records with their related Job, ordered by `savedAt` descending.

### `GET /saved-jobs/check/:jobId`

```json
{
  "success": true,
  "data": {
    "saved": true
  }
}
```

### `DELETE /saved-jobs/:jobId`

`jobId` is the Job UUID, not the SavedJob integer ID.

```json
{
  "success": true,
  "data": {
    "removed": true
  }
}
```

## Applications

All application endpoints require a valid backend JWT. Applications are separate
from saved jobs; saving and tracking are independent.

Statuses: `APPLIED`, `SCREENING`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`.

### `POST /applications`

```json
{
  "jobId": "job-uuid",
  "status": "APPLIED",
  "appliedAt": "2026-12-04T12:00:00.000Z",
  "notes": "Optional text"
}
```

`status`, `appliedAt`, and `notes` are optional. New applications default to
`APPLIED`. Returns `201` with the application and its related Job.

Possible errors:

- `404` when the Job does not exist;
- `409` when the user already tracks the Job;
- `400` for invalid status, date, or notes over 10,000 characters.

### `GET /applications`

Returns the authenticated user's applications ordered by `updatedAt`
descending. Optional query parameters:

- `status` — one application status;
- `search` — case-insensitive company or position search.

### `GET /applications/check/:jobId`

```json
{
  "success": true,
  "data": {
    "tracked": true,
    "status": "INTERVIEW"
  }
}
```

### `PATCH /applications/:id`

Accepts any of `status`, `appliedAt`, and `notes`. Returns `404` when the record
does not exist or belongs to another user.

### `DELETE /applications/:id`

Returns:

```json
{
  "success": true,
  "data": {
    "removed": true
  }
}
```

## Statistics

### `GET /stats`

Authentication: not required.

Returns:

- total active jobs;
- jobs added since the API server's local start-of-day boundary;
- counts by source;
- counts by employment type.

`GET /stats/sources` currently returns the same payload.

## Administration

All `/admin/*` endpoints require:

1. a valid backend bearer token; and
2. a token email listed in `ADMIN_EMAILS`.

Unauthenticated requests return `401`. Authenticated users outside the allowlist return `403`.

### `POST /admin/scrape`

Runs all configured scrapers:

```json
{}
```

Runs one configured source:

```json
{
  "source": "RemoteOK"
}
```

The scrape currently runs inside the HTTP request process. The endpoint can consume significant time and browser resources and should not be exposed publicly without additional rate and resource controls.

### `GET /admin/scrape`

Returns `405 Method Not Allowed` for an authorized administrator. Use `POST`.

### `GET /admin/scrape/logs`

Supports `page` and `limit`; returns persisted ScrapeLog records newest first.

### `GET /admin/scrape/stats`

Returns scrape statistics calculated from logs created during the previous 24 hours.

### `DELETE /admin/cache`

Invalidates job-list, job-detail, and statistics cache keys.

### `GET /admin/cache/stats`

Returns Redis keyspace hits, misses, hit rate, and the current key count.

## Current API limitations

- Error messages are strings rather than structured error objects/codes.
- Administrative scraping runs synchronously in the API process.
- API versioning is expressed in the URL, but no compatibility policy is defined yet.
- Application reminders and notifications are not implemented.

## Related documentation

- [Authentication architecture](../architecture/authentication.md)
- [Configuration](configuration.md)
- [Database](database.md)
- [Search and caching](../architecture/search-and-caching.md)
