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

## Source coverage

- `.github/workflows/ci.yml` — 120 indexed sections: name, on, pull_request, branches, push, …. Sections: .github/workflows/ci.yml (L1–173); name (L1–2); on (L3–8); pull_request (L4–5); branches (L5–5); push (L6–8); branches (L7–8); jobs (L9–173)
- `.npmrc` — configuration file .npmrc. Sections: .npmrc (L1–2)
- `.nvmrc` — configuration file .nvmrc. Sections: .nvmrc (L1–2)
- `apps/api/package.json` — 10 indexed sections: name, version, description, author, private, …. Sections: apps/api/package.json (L1–102); name (L2–2); version (L3–3); description (L4–4); author (L5–5); private (L6–6); license (L7–7); scripts (L8–37)
- `apps/api/test/app.e2e-spec.ts` — 16 indexed sections: API endpoints (e2e), GET / returns hello world, GET /dishes filters by dishType, GET /dishes supports archived filter, GET /dishes supports pagination and search, …. Sections: apps/api/test/app.e2e-spec.ts (L1–425); API endpoints (e2e) (L19–201); GET / returns hello world (L202–208); GET /dishes filters by dishType (L209–223); GET /dishes supports archived filter (L224–234); GET /dishes supports pagination and search (L235–264); returns readable validation errors (L265–277); POST /dishes rejects missing auth token (L278–289)
- `apps/api/test/app.real.e2e-spec.ts` — 2 indexed sections: register -> create dish -> list -> random -> archive -> unarchive critical path, enforces ownership: another user cannot archive dish. Sections: apps/api/test/app.real.e2e-spec.ts (L1–143); register -> create dish -> list -> random -> archive -> unarchive critical path (L44–111); enforces ownership: another user cannot archive dish (L112–143)
- `apps/api/test/jest-e2e.json` — 6 indexed sections: moduleFileExtensions, rootDir, testEnvironment, testRegex, moduleNameMapper, …. Sections: apps/api/test/jest-e2e.json (L1–13); moduleFileExtensions (L2–2); rootDir (L3–3); testEnvironment (L4–4); testRegex (L5–5); moduleNameMapper (L6–8); transform (L9–13)
- `apps/api/test/jest-real-e2e.json` — 5 indexed sections: moduleFileExtensions, rootDir, testRegex, transform, testEnvironment. Sections: apps/api/test/jest-real-e2e.json (L1–10); moduleFileExtensions (L2–2); rootDir (L3–3); testRegex (L4–4); transform (L5–7); testEnvironment (L8–10)
- `apps/api/test/mocks/contracts.ts` — 1 indexed section: RandomNextRequestSchema. Sections: apps/api/test/mocks/contracts.ts (L1–7); RandomNextRequestSchema (L3–7)
- `apps/mobile/App.test.tsx` — 10 indexed sections: createJsonResponse, Mobile MVP flows, sends public random request with dishType filter when selected, restores a valid stored session, does not send create request when required fields are empty, …. Sections: apps/mobile/App.test.tsx (L1–333); createJsonResponse (L18–25); Mobile MVP flows (L26–34); sends public random request with dishType filter when selected (L35–76); restores a valid stored session (L77–91); does not send create request when required fields are empty (L92–100); loads selected dish into edit mode and shows Save Changes (L101–150); archives selected dish with DELETE request (L151–210)
- `apps/mobile/package.json` — 7 indexed sections: name, version, main, scripts, dependencies, …. Sections: apps/mobile/package.json (L1–31); name (L2–2); version (L3–3); main (L4–4); scripts (L5–11); dependencies (L12–19); devDependencies (L20–28); private (L29–31)
- `docs/engineering-baseline-stage-3.md` — 10 indexed sections: Stage 3 Engineering Baseline, Runtime policy, Verification matrix, Synthetic API latency, Current application behavior, …. Sections: docs/engineering-baseline-stage-3.md (L1–140); Stage 3 Engineering Baseline (L1–140); Runtime policy (L13–26); Verification matrix (L27–61); Synthetic API latency (L62–74); Current application behavior (L75–106); API (L77–92); Mobile (L93–106)
- `package.json` — 8 indexed sections: name, private, version, engines, packageManager, …. Sections: package.json (L1–66); name (L2–2); private (L3–3); version (L4–4); engines (L5–7); packageManager (L8–8); workspaces (L9–12); scripts (L13–59)
- `scripts/check-node-version.mjs` — 1 indexed section: validateRuntime. Sections: scripts/check-node-version.mjs (L1–83); validateRuntime (L32–83)
- `scripts/check-node-version.spec.mjs` — 4 indexed sections: accepts the pinned Node.js and npm versions, rejects an older Node.js version, rejects a package manager version outside the pin, rejects a missing package manager identity. Sections: scripts/check-node-version.spec.mjs (L1–44); accepts the pinned Node.js and npm versions (L5–14); rejects an older Node.js version (L15–24); rejects a package manager version outside the pin (L25–34); rejects a missing package manager identity (L35–44)

## Graph relations

- Depends on: [Workspace runtime and tooling](RandoMeal--Tooling--Workspace), [Continuous integration and test runners](RandoMeal--Delivery--CI), [Local runtime and environment](RandoMeal--Infrastructure--Local), [Production deployment and operations](RandoMeal--Infrastructure--Production)
- Related: [Current versus target migration map](RandoMeal--Architecture--Current-vs-Target), [Current legacy API surface](RandoMeal--API--Current-Legacy-Surface), [Current mobile shell](RandoMeal--Mobile--Current-Shell), [QA, security, and release gates](RandoMeal--Quality--QA-Strategy)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`stage 3` · `engineering baseline` · `runtime` · `coverage` · `latency` · `recovery` · `baseline` · `инженерный baseline`
