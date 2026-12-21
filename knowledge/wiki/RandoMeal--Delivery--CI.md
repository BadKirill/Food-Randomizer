# Continuous integration and test runners

GitHub Actions API, mobile, and live contract jobs plus local headless, background, and mobile headful runners.

Status: **current**
Authority: **current-code**

## Rules and patterns

- Knowledge validation must run before expensive build and test jobs.
- CI validates local knowledge freshness and contracts without contacting Notion or gating pull requests on external Wiki freshness.
- API CI uses PostgreSQL 16 and applies current Prisma migrations before real E2E tests.
- CI runs npm audit on the entire installed workspace, including development tools. Critical advisories and audit failures block the API job.
- Runtime and fixture guards run before npm ci. Test entry points must reject unsafe targets before loading Prisma or any installed dependency.
- Mobile CI runs Jest and TypeScript no-emit checks.
- The headless runner does not itself start the live API required by the contract smoke.
- API CI runs lint, type checks, content integrity and disjoint mocked and disposable database suites. The contract job seeds its own local PostgreSQL service and requires a loopback API.
- Dependency updates are proposed weekly for npm workspaces and GitHub Actions. Administrator branch settings require separate verification.

## Source coverage

- `.github/CODEOWNERS` — text file CODEOWNERS. Sections: .github/CODEOWNERS (L1–2)
- `.github/dependabot.yml` — 10 indexed sections: version, updates, directory, schedule, interval, …. Sections: .github/dependabot.yml (L1–13); version (L1–1); updates (L2–13); directory (L4–4); schedule (L5–6); interval (L6–6); open-pull-requests-limit (L7–8); directory (L9–9)
- `.github/pull_request_template.md` — 3 indexed sections: Scope and acceptance criteria, Checks and results, Remaining risks and follow-up. Sections: .github/pull_request_template.md (L1–10); Scope and acceptance criteria (L1–2); Checks and results (L3–8); Remaining risks and follow-up (L9–10)
- `.github/workflows/ci.yml` — 134 indexed sections: name, on, pull_request, branches, push, …. Sections: .github/workflows/ci.yml (L1–192); name (L1–2); on (L3–8); pull_request (L4–5); branches (L5–5); push (L6–8); branches (L7–8); jobs (L9–192)
- `apps/api/prisma/fixture-safety.cjs` — 3 indexed sections: optedIn, assertDisposableDatabase, testOrigin. Sections: apps/api/prisma/fixture-safety.cjs (L1–20); optedIn (L1–4); assertDisposableDatabase (L5–11); testOrigin (L12–20)
- `scripts/fixture-safety.spec.mjs` — 5 indexed sections: fixture guard requires both opt-in and an isolated local database, mocked e2e and real suites are disjoint, contract check cannot silently pass without an API, contract guard only accepts an opted-in local origin, fixture entry points stop before connecting to a database without consent. Sections: scripts/fixture-safety.spec.mjs (L1–54); fixture guard requires both opt-in and an isolated local database (L8–19); mocked e2e and real suites are disjoint (L20–27); contract check cannot silently pass without an API (L28–33); contract guard only accepts an opted-in local origin (L34–43); fixture entry points stop before connecting to a database without consent (L44–54)
- `scripts/run-mobile-headful.sh` — shell file run-mobile-headful.sh. Sections: scripts/run-mobile-headful.sh (L1–6)
- `scripts/run-tests-background.sh` — shell file run-tests-background.sh. Sections: scripts/run-tests-background.sh (L1–7)
- `scripts/run-tests-headless.sh` — shell file run-tests-headless.sh. Sections: scripts/run-tests-headless.sh (L1–8)
- `scripts/test-mobile-api-contract.mjs` — javascript file test-mobile-api-contract.mjs. Sections: scripts/test-mobile-api-contract.mjs (L1–93)

## Graph relations

- Depends on: [Workspace runtime and tooling](RandoMeal--Tooling--Workspace), [Knowledge system](RandoMeal--Governance--Knowledge-System)
- Related: [QA, security, and release gates](RandoMeal--Quality--QA-Strategy), [Production deployment and operations](RandoMeal--Infrastructure--Production)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`ci` · `github actions` · `test runner` · `coverage` · `pipeline` · `пайплайн`
