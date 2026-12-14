# Authentication Architecture

## Summary

JobLens uses a two-layer authentication flow:

1. The Express API validates credentials and issues a backend JWT.
2. The Next.js frontend uses NextAuth Credentials to hold that JWT inside its own JWT-backed session.

NextAuth does not query PostgreSQL or Prisma directly. User lookup, password verification, registration, and backend authorization remain responsibilities of the Express API.

## Components

| Component | Responsibility |
| --- | --- |
| `frontend/lib/auth.ts` | Configures NextAuth Credentials, session callbacks, and sign-in behavior. |
| `frontend/app/api/auth/[...nextauth]/route.ts` | Exposes the NextAuth route handlers. |
| `frontend/components/SessionProvider.tsx` | Makes the NextAuth session available to client components. |
| `frontend/lib/auth-utils.ts` | Provides frontend authentication hooks and sign-out behavior. |
| `api/src/controllers/auth.controller.ts` | Registers users, validates credentials, and issues backend JWTs. |
| `api/src/middleware/auth.middleware.ts` | Verifies backend bearer tokens and protects user/admin endpoints. |
| Prisma `User` model | Stores user identity and bcrypt password hashes. |

## Sign-in flow

```mermaid
sequenceDiagram
    participant U as User
    participant N as Next.js / NextAuth
    participant A as Express API
    participant P as Prisma / PostgreSQL

    U->>N: Submit email and password
    N->>A: POST /api/v1/auth/login
    A->>P: Find user by normalized email
    P-->>A: User and password hash
    A->>A: Verify with bcrypt
    A-->>N: User data and long-lived backend JWT
    N->>N: Store backend JWT in NextAuth JWT
    N-->>U: NextAuth session
```

The backend JWT is exposed to authenticated frontend code as `session.backendToken`. Requests to protected Express endpoints send it as:

```http
Authorization: Bearer <backend-token>
```

## Registration

`POST /api/v1/auth/register`:

- requires `name`, `email`, and `password`;
- normalizes the email to lowercase;
- requires a two-word full name;
- requires a password of at least eight characters;
- hashes the password with bcrypt before persistence;
- returns only a success message; the password is stored as a bcrypt hash and no
  token or session is issued;
- re-registering an email that is still unverified refreshes the pending name,
  password, and verification link.

Registration does not automatically create a NextAuth session. The user signs in after registration.

## Token revocation

Every user row has a `tokenVersion`. Backend JWTs embed the value at signing
time, and `requireAuth` compares it with the stored value on each request.

- Changing a password increments `tokenVersion`, which invalidates every
  previously issued JWT immediately.
- Password reset increments `tokenVersion` by default, which signs the user out
  of every other session. The user can opt out to keep existing sessions valid;
  the new session is signed in either way.
- Deleting the account removes the row, so all tokens fail the lookup.
- Name changes do not bump the version; existing tokens stay valid.

`requireAuth` performs one indexed user lookup per authenticated request. That is
the cost of real revocation.

## Session lifetime

The backend token and the frontend session both stay valid as long as the user keeps using the app:

- the Express API signs backend JWTs with `expiresIn: "60d"`;
- NextAuth uses a JWT session with `maxAge: 60 * 24 * 60 * 60` and rolls it forward every 24 hours through `updateAge`.

The frontend never re-mints the backend token, so the session lifetime must not exceed the token lifetime. Revocation is handled by `tokenVersion`: a password change invalidates every previously issued backend JWT immediately. If the API still rejects a token, the client dispatches `joblens:unauthorized` and signs the user out instead of failing silently.

## Authorization

### Public endpoints

Job browsing, job details, statistics, registration, login, and health endpoints are public.

### Authenticated user endpoints

The following require a valid backend JWT:

- `GET /api/v1/auth/me`
- all `/api/v1/saved-jobs` endpoints
- all `/api/v1/applications` endpoints

Saved jobs and applications are scoped to the authenticated user's integer ID.
Application updates and deletes use `(id, userId)` filters and return `404` for
another user's record.

### Administrative endpoints

All `/api/v1/admin/*` endpoints require:

1. a valid backend JWT; and
2. a token email listed in the comma-separated `ADMIN_EMAILS` environment variable.

If `ADMIN_EMAILS` is empty or the email is not listed, access is denied with `403 Forbidden`. This is an allowlist, not a database-backed role system.

## Secrets

`JWT_SECRET` signs and verifies backend JWTs. `NEXTAUTH_SECRET` signs the frontend NextAuth session. They are independent secrets and must be set explicitly.

The application no longer uses hard-coded fallback secrets:

- backend startup fails when `JWT_SECRET` is missing;
- Docker Compose fails configuration when `JWT_SECRET`, `AUTH_SECRET`, or `ADMIN_EMAILS` is missing.

Do not commit real values. Copy the supplied `.env.example` files and replace every placeholder locally.

## Known limitations

- Credentials authentication has no refresh-token flow.
- Email verification and password reset are implemented. Multi-factor authentication and account lockout are not implemented.
- Backend JWTs are revoked on password change through `tokenVersion`; a token issued after the change remains valid until expiry.
- Administrative authorization uses configuration rather than a persisted role model.
- Auth endpoints use in-process rate limiting; distributed rate limiting is not implemented.
- Changing `ADMIN_EMAILS` affects new requests immediately, but existing JWTs remain valid for authentication until expiry.

## Related documentation

- [REST API reference](../reference/api.md)
- [Configuration](../reference/configuration.md)
- [Database](../reference/database.md)
- [Architecture overview](overview.md)
