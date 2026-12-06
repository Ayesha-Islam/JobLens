# Module boundaries

The API is a modular monolith. Each directory owns one concern, and dependencies
point inward toward the domain.

```text
api/src/
  domain/          shared job, scrape, and job-type contracts
  scrapers/        source adapters, HTTP, registry, manager
    sources/       one file per provider
  pipeline/        description, validation, enrichment, processor façade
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
- `scrapers` do not import repositories, Prisma, or Express. A source adapter
  may import the domain, HTTP helpers, job builder, and base class.
- `pipeline` owns validation and enrichment. Only `pipeline/enrich.ts` may
  import Puppeteer.
- `repositories` own Prisma access. They do not import controllers, scrapers, or
  HTTP concerns.
- `services` orchestrate repositories, cache, and pipeline behavior.
- `controllers` translate HTTP only. They delegate to services.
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
