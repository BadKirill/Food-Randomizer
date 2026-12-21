# Seed and legacy content

Legacy dish seed, ownership backfill, and data-quality risks that require quarantine, normalization, provenance, and review before product recommendations.

Status: **mixed**
Authority: **current-code-with-audit-constraints**

## Rules and patterns

- Do not treat seed content as verified or allergen-safe product inventory.
- Preserve provenance and quarantine status during migration.
- Normalize ingredients, units, dietary labels, steps, and duplicate content before recommendation eligibility.
- Legacy ownership assignment must be explicit and auditable.
- Seed and real E2E require explicit RANDOMEAL_DISPOSABLE_DB=1 in test or development with a loopback randomeal_test database. Never run these resets against the persistent Compose database.

## Source coverage

- `apps/api/prisma/assign-legacy-owner.js` — 1 indexed section: main. Sections: apps/api/prisma/assign-legacy-owner.js (L1–44); main (L6–44)
- `apps/api/prisma/check-fixtures.cjs` — javascript file check-fixtures.cjs. Sections: apps/api/prisma/check-fixtures.cjs (L1–2)
- `apps/api/prisma/fixture-safety.cjs` — 3 indexed sections: optedIn, assertDisposableDatabase, testOrigin. Sections: apps/api/prisma/fixture-safety.cjs (L1–20); optedIn (L1–4); assertDisposableDatabase (L5–11); testOrigin (L12–20)
- `apps/api/prisma/seed.js` — 3 indexed sections: normalizeDishName, parseDetailedSteps, main. Sections: apps/api/prisma/seed.js (L1–582); normalizeDishName (L448–451); parseDetailedSteps (L452–510); main (L511–582)
- `docs/product/audit-and-migration.md` — 13 indexed sections: Current-state audit and migration matrix, 0. Discovery correction (2026-07-14), 1. Verified baseline, 2. Reuse / refactor / replace, 3. Critical gaps against the PRD, …. Sections: docs/product/audit-and-migration.md (L1–145); Current-state audit and migration matrix (L1–145); 0. Discovery correction (2026-07-14) (L7–23); 1. Verified baseline (L24–34); 2. Reuse / refactor / replace (L35–62); 3. Critical gaps against the PRD (L63–80); 4. Migration slices (L81–121); Slice A - foundation without UX change (L83–93)
- `scripts/fixture-safety.spec.mjs` — 5 indexed sections: fixture guard requires both opt-in and an isolated local database, mocked e2e and real suites are disjoint, contract check cannot silently pass without an API, contract guard only accepts an opted-in local origin, fixture entry points stop before connecting to a database without consent. Sections: scripts/fixture-safety.spec.mjs (L1–54); fixture guard requires both opt-in and an isolated local database (L8–19); mocked e2e and real suites are disjoint (L20–27); contract check cannot silently pass without an API (L28–33); contract guard only accepts an opted-in local origin (L34–43); fixture entry points stop before connecting to a database without consent (L44–54)

## Graph relations

- Depends on: [Current Prisma data model](RandoMeal--Data--Current-Prisma)
- Related: [Target product data model](RandoMeal--Data--Target-Model), [Current dish catalog and ownership](RandoMeal--Backend--Catalog-Ownership)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`seed` · `content` · `legacy data` · `backfill` · `recipes` · `контент` · `рецепты`
