# Module boundaries

The API is a modular monolith. Each directory owns one concern, and dependencies
point inward toward the domain.

```text
api/src/
  domain/          shared job, scrape, and job-type contracts
  scrapers/        source adapters, HTTP, registry, manager
    sources/       one file per provider
  pipeline/        description, validation, eligibility, enrichment
  repositories/    Prisma reads/writes and record mapping
  services/        cache-aware use cases
  controllers/     HTTP request/response translation
  middleware/      auth and rate limiting
  routes/          route composition
  cli/             thin command entries
  script/          backfills, benchmarks, and checks
```

## Dependency rules

- `domain` imports no service, repository, scraper, pipeline, controller, or
  middleware module.
- `scrapers` do not import `@prisma/client`, Express, or repositories. The
  manager persists scrape logs through `lib/prisma`; a source adapter may
  import the domain, HTTP helpers, job builder, and base class.
- `pipeline` owns validation and enrichment. Inside `pipeline`, only
  `enrich.ts` may import Puppeteer; `scrapers/base.ts` owns the browser wrapper
  for source adapters.
- `repositories` own Prisma persistence and record mapping; they do not
  translate HTTP. They receive the shared container for database access.
- `services` orchestrate persistence, cache, and pipeline behavior.
- `controllers` translate HTTP and delegate to services. The admin controller
  also drives the scraper manager for operational routes.
- `cli` wires dependencies and exits. It contains no provider or pipeline logic.

## Checks

Run the boundary and file-size check from `api/`:

```bash
npm run check:boundaries
```

The check rejects imports that cross the rules above and files over 600 lines.
Keep new files focused; a source adapter should usually stay under 150 lines.

## Adding a provider

1. Add `api/src/scrapers/sources/<name>.ts` extending `JobBoardScraper`.
2. Import shared mapping from `api/src/scrapers/job-builder.ts`.
3. Register the adapter in `api/src/scrapers/manager.ts`.
4. Add a fixture-based test for the adapter.
5. Run `npm test`, `npm run build`, and `npm run check:boundaries`.

## User features

Saved jobs and application tracking follow the same layering:

- `api/src/services/application.service.ts` owns application use cases;
- `api/src/controllers/application.controller.ts` translates HTTP;
- `api/src/routes/index.ts` composes the authenticated routes;
- `frontend/app/(public)/applications/` and
  `frontend/components/applications/` own the tracker UI.

Application queries always scope by `userId`. The tracker is separate from
saved-job bookmarks; see [Application tracking](application-tracking.md).
