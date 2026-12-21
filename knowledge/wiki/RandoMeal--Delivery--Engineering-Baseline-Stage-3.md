# Stage 3 engineering baseline

Versioned before-state evidence for runtime policy, clean checkout, CI, build and test health, coverage, synthetic API latency, mobile state, deployment topology and database recovery gaps before product redesign.

Status: **current**
Authority: **current-code-and-measured-snapshot**

## Rules and patterns

- Treat the dated measurements as a before-state snapshot and rerun them after toolchain or infrastructure changes.
- The repository policy is Node 20.19.4 or newer with npm 10.8.2; preflight must reject both Node and package-manager mismatches.
- A clean checkout must generate Prisma Client and build the shared contracts package before API build or tests.
- Skipped database, live contract, device, latency and recovery checks are not release evidence.
- Baseline work is additive and must preserve current user flow, API behavior, schema and stored data.
- Run npm run setup on a clean checkout. Local December evidence uses Node 20.19.4, npm 10.8.2 and disposable PostgreSQL 16 fixtures. Hosted CI and representative device evidence remain separate.
- Use no-fix API lint with zero warnings. Check test types as well as production builds and omit query strings from request logs.

## Source coverage

- `.github/workflows/ci.yml` — 134 indexed sections: name, on, pull_request, branches, push, …. Sections: .github/workflows/ci.yml (L1–192); name (L1–2); on (L3–8); pull_request (L4–5); branches (L5–5); push (L6–8); branches (L7–8); jobs (L9–192)
- `.npmrc` — configuration file .npmrc. Sections: .npmrc (L1–2)
- `.nvmrc` — configuration file .nvmrc. Sections: .nvmrc (L1–2)
- `apps/api/package.json` — 10 indexed sections: name, version, description, author, private, …. Sections: apps/api/package.json (L1–102); name (L2–2); version (L3–3); description (L4–4); author (L5–5); private (L6–6); license (L7–7); scripts (L8–37)
- `apps/api/src/common/request-logger.middleware.spec.ts` — 1 indexed section: logs request timing without query parameters or credentials. Sections: apps/api/src/common/request-logger.middleware.spec.ts (L1–24); logs request timing without query parameters or credentials (L6–24)
- `apps/api/test/app.e2e-spec.ts` — 16 indexed sections: API endpoints (e2e), GET / returns hello world, GET /dishes filters by dishType, GET /dishes supports archived filter, GET /dishes supports pagination and search, …. Sections: apps/api/test/app.e2e-spec.ts (L1–429); API endpoints (e2e) (L19–201); GET / returns hello world (L202–208); GET /dishes filters by dishType (L209–223); GET /dishes supports archived filter (L224–234); GET /dishes supports pagination and search (L235–264); returns readable validation errors (L265–281); POST /dishes rejects missing auth token (L282–293)
- `apps/api/test/app.real.e2e-spec.ts` — 3 indexed sections: API real e2e (api -> db -> api), register -> create dish -> list -> random -> archive -> unarchive critical path, enforces ownership: another user cannot archive dish. Sections: apps/api/test/app.real.e2e-spec.ts (L1–151); API real e2e (api -> db -> api) (L13–46); register -> create dish -> list -> random -> archive -> unarchive critical path (L47–116); enforces ownership: another user cannot archive dish (L117–151)
- `apps/api/test/jest-e2e.json` — 6 indexed sections: moduleFileExtensions, rootDir, testEnvironment, testRegex, moduleNameMapper, …. Sections: apps/api/test/jest-e2e.json (L1–13); moduleFileExtensions (L2–2); rootDir (L3–3); testEnvironment (L4–4); testRegex (L5–5); moduleNameMapper (L6–8); transform (L9–13)
- `apps/api/test/jest-real-e2e.json` — 5 indexed sections: moduleFileExtensions, rootDir, testRegex, transform, testEnvironment. Sections: apps/api/test/jest-real-e2e.json (L1–10); moduleFileExtensions (L2–2); rootDir (L3–3); testRegex (L4–4); transform (L5–7); testEnvironment (L8–10)
- `apps/api/test/mocks/contracts.ts` — 1 indexed section: RandomNextRequestSchema. Sections: apps/api/test/mocks/contracts.ts (L1–7); RandomNextRequestSchema (L3–7)
- `apps/mobile/App.test.tsx` — 13 indexed sections: createJsonResponse, recordingSession, Mobile MVP flows, records auto-display only on modal show and never includes private dish or filter data, sends public random request with dishType filter when selected, …. Sections: apps/mobile/App.test.tsx (L1–398); createJsonResponse (L20–28); recordingSession (L29–39); Mobile MVP flows (L40–48); records auto-display only on modal show and never includes private dish or filter data (L49–72); sends public random request with dishType filter when selected (L73–114); observes successful registration and creation without exposing the form (L115–139); restores a valid stored session (L140–154)
- `apps/mobile/package.json` — 7 indexed sections: name, version, main, scripts, dependencies, …. Sections: apps/mobile/package.json (L1–31); name (L2–2); version (L3–3); main (L4–4); scripts (L5–11); dependencies (L12–19); devDependencies (L20–28); private (L29–31)
- `docs/engineering-baseline-stage-3.md` — 13 indexed sections: Stage 3 Engineering Baseline, Runtime policy at the August snapshot, Verification matrix, Synthetic API latency, Current application behavior, …. Sections: docs/engineering-baseline-stage-3.md (L1–232); Stage 3 Engineering Baseline (L1–232); Runtime policy at the August snapshot (L15–28); Verification matrix (L29–63); Synthetic API latency (L64–76); Current application behavior (L77–108); API (L79–94); Mobile (L95–108)
- `package.json` — 8 indexed sections: name, private, version, engines, packageManager, …. Sections: package.json (L1–67); name (L2–2); private (L3–3); version (L4–4); engines (L5–7); packageManager (L8–8); workspaces (L9–12); scripts (L13–60)
- `README.md` — 10 indexed sections: Food Randomizer Monorepo Blueprint, Stack, Repo Layout, Environment Strategy, Mobile, …. Sections: README.md (L1–156); Food Randomizer Monorepo Blueprint (L1–156); Stack (L12–18); Repo Layout (L19–27); Environment Strategy (L28–45); Mobile (L29–36); API (L37–45); Local Development (L46–78)
- `scripts/check-node-version.mjs` — 1 indexed section: validateRuntime. Sections: scripts/check-node-version.mjs (L1–83); validateRuntime (L32–83)
- `scripts/check-node-version.spec.mjs` — 4 indexed sections: accepts the pinned Node.js and npm versions, rejects an older Node.js version, rejects a package manager version outside the pin, rejects a missing package manager identity. Sections: scripts/check-node-version.spec.mjs (L1–44); accepts the pinned Node.js and npm versions (L5–14); rejects an older Node.js version (L15–24); rejects a package manager version outside the pin (L25–34); rejects a missing package manager identity (L35–44)
- `scripts/fixture-safety.spec.mjs` — 5 indexed sections: fixture guard requires both opt-in and an isolated local database, mocked e2e and real suites are disjoint, contract check cannot silently pass without an API, contract guard only accepts an opted-in local origin, fixture entry points stop before connecting to a database without consent. Sections: scripts/fixture-safety.spec.mjs (L1–54); fixture guard requires both opt-in and an isolated local database (L8–19); mocked e2e and real suites are disjoint (L20–27); contract check cannot silently pass without an API (L28–33); contract guard only accepts an opted-in local origin (L34–43); fixture entry points stop before connecting to a database without consent (L44–54)

## Graph relations

- Depends on: [Workspace runtime and tooling](RandoMeal--Tooling--Workspace), [Continuous integration and test runners](RandoMeal--Delivery--CI), [Local runtime and environment](RandoMeal--Infrastructure--Local), [Production deployment and operations](RandoMeal--Infrastructure--Production)
- Related: [Current versus target migration map](RandoMeal--Architecture--Current-vs-Target), [Current legacy API surface](RandoMeal--API--Current-Legacy-Surface), [Current mobile shell](RandoMeal--Mobile--Current-Shell), [QA, security, and release gates](RandoMeal--Quality--QA-Strategy)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`stage 3` · `engineering baseline` · `runtime` · `coverage` · `latency` · `recovery` · `baseline` · `инженерный baseline`
