# Configuration reference

Copy the supplied examples before running the application:

```bash
cp api/.env.example api/.env
cp frontend/.env.example frontend/.env.local
```

For Docker Compose, copy the root example:

```bash
cp .env.example .env
```

Replace every secret placeholder. Do not commit any populated `.env` file.

## Backend

### Required

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by the application and shared `pg` pool. Use Neon's pooled URL for application traffic. |
| `DATABASE_URL_UNPOOLED` | Optional direct PostgreSQL connection string used by Prisma CLI operations such as migrations and Studio. Falls back to `DATABASE_URL` when unset. |
| `JWT_SECRET` | Signs and verifies backend JWTs (`60d`). Startup fails if it is missing. |

### Runtime and HTTP

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `production`, or `test`. |
| `PORT` | No | `3001` | Express API port. |
| `FRONTEND_URL` | Yes | — | Public frontend origin used for production CORS and verification/password-reset links. |

### Administrative authorization

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `ADMIN_EMAILS` | Required to use admin routes | Empty allowlist | Comma-separated user emails allowed to call `/api/v1/admin/*`. |

An empty or missing `ADMIN_EMAILS` value denies administrative access. Email matching is trimmed and case-insensitive.

Example:

```env
ADMIN_EMAILS=ayesha@example.com,second-admin@example.com
```

### Email

Required for verification emails and password-reset links.

| Variable | Required | Description |
| --- | --- | --- |
| `EMAIL_USER` | Yes | SMTP account user. Startup fails if missing. |
| `EMAIL_APP_PASSWORD` | Yes | SMTP app password. Startup fails if missing. |
| `EMAIL_FROM` | Yes | From address used in outgoing mail. Startup fails if missing. |

The frontend URL used in those emails comes from `FRONTEND_URL`.

### Scheduler

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `ENABLE_SCHEDULER` | No | `false` | Starts the daily `02:00` scraper schedule when set to `true`. |

The scheduler runs inside the API process. It has an in-memory overlap guard,
which is not shared across replicas.

### Rate limiting

Limits are in-process and keyed by client IP. They reset when the API restarts
and are not shared between replicas.

| Scope | Window | Limit |
| --- | ---: | ---: |
| Global API traffic | 15 min | 300 |
| Login | 15 min | 10 |
| Registration | 60 min | 5 |
| Forgot password | 60 min | 5 |
| Auth ticket exchange | 15 min | 20 |

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `TRUST_PROXY` | No | `false` | Express `trust proxy` setting. Leave unset unless a trusted reverse proxy strips `X-Forwarded-For`; accepts `true`/`false`, a hop count, or a comma-separated host list. |
| `RATE_LIMIT_DISABLED` | No | `false` | Bypasses all rate limiters. Intended for tests only. |

### Redis

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `REDIS_URL` | No | — | Complete Redis connection URI. A reachable Redis service is required by API startup. |

The API requires Redis during container startup. After startup, job read
operations fall back to PostgreSQL and cache writes become no-ops when Redis is
unavailable. The standalone scraper still needs `REDIS_URL` to construct the
cache client, but continues with PostgreSQL if the connection itself fails.

### PostgreSQL pool

| Variable | Required | Development default | Production default |
| --- | --- | --- | --- |
| `DB_POOL_MAX` | No | `2` | `20` |
| `DB_POOL_IDLE_TIMEOUT_MS` | No | `10000` | `30000` |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | No | `15000` | `10000` |
| `DB_SSL` | No | Disabled | Enabled for Neon and `db.prisma.io` URLs, or when set to `true`/`1`. |

### Scraper behavior

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `ENABLE_EXPERIMENTAL_SOURCES` | No | `false` | Includes experimental sources such as NoDesk when set to `true`. |
| `PUPPETEER_EXECUTABLE_PATH` | In containers | — | Chromium binary used by Puppeteer. Compose sets `/usr/bin/chromium`. |
| `PUPPETEER_NO_SANDBOX` | No | `false` | Adds `--no-sandbox` and `--no-zygote` for hosts that cannot run the Chromium sandbox. Do not set this in a sandbox-capable production environment. |
| `DEBUG` | No | `false` | Enables additional processing diagnostics. |
| `TRACE` | No | `false` | Enables the most detailed scraper/processor tracing. |

## Frontend

| Variable | Required | Local default in code | Description |
| --- | --- | --- | --- |
| `NEXTAUTH_SECRET` | Yes | None | Signs the frontend NextAuth JWT session. |
| `AUTH_SECRET` | Yes in Compose | None | Root `.env` value that Compose maps to `NEXTAUTH_SECRET`. |
| `NEXTAUTH_URL` | Recommended | Framework-derived | Public frontend URL. Use `http://localhost:3000` locally. |
| `AUTH_URL` | `docker-compose.local.yml` only | Derived from `NEXTAUTH_URL` | Auth.js v5 alias set by the local Compose file from `NEXTAUTH_URL`. |
| `INTERNAL_API_URL` | Yes in containers | `http://api:3001/api/v1` | Server-side API target used by the Next.js `/api/v1` proxy. Use `http://localhost:3001/api/v1` for local development. |
| `API_PROXY_TARGET` | No | Derived from `INTERNAL_API_URL` | Explicit override for the Next.js proxy target. |
| `NODE_ENV` | No | `development` | Frontend runtime mode. |
| `PORT` | No | `3000` | Next.js port. |

Docker Compose accepts `AUTH_SECRET` in the root `.env` and passes it to the frontend as `NEXTAUTH_SECRET`.

The browser calls same-origin `/api/v1`; Next.js rewrites those requests to
`INTERNAL_API_URL`. `NEXT_PUBLIC_API_URL` is no longer used.

## Secret separation

Use independent random values:

```text
AUTH_SECRET / NEXTAUTH_SECRET
    signs the frontend NextAuth session

JWT_SECRET
    signs the backend API bearer token
```

Do not reuse database passwords for either secret.

## Startup validation

- Missing `DATABASE_URL` stops backend configuration.
- Missing `JWT_SECRET` stops backend configuration.
- An unreachable Redis service stops the current API bootstrap.
- Docker Compose refuses to render when `JWT_SECRET`, `AUTH_SECRET`, or `ADMIN_EMAILS` is unset.
- A missing `ADMIN_EMAILS` in non-Docker local development leaves all admin endpoints forbidden.

## Related documentation

- [Authentication architecture](../architecture/authentication.md)
- [REST API reference](api.md)
- [Local development](../guides/local-development.md)
