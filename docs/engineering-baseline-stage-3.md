# Stage 3 Engineering Baseline

**December update** · [Local verification and open work](#december-verification)
supersede the August status and remaining actions. The original measurements below are
retained for comparison.

Snapshot date: **2026-08-26**

Source checkout: `codex/stage-0-full-flow-v2`, baseline revision `30b565126330373eb0549c9b968a2492b35a0c63`

This document records the before-state for Stage 3. The engineering package adds runtime gates,
contract build ordering and CI checks only. It does not change the mobile flow, API behavior,
database schema or stored data.

## Runtime policy at the August snapshot

| Item | Repository policy | Observed locally |
| --- | --- | --- |
| Node.js | `>=20.19.4`; `.nvmrc` pins `20.19.4` | `20.12.1` in the default shell: unsupported |
| Package manager | `npm@10.8.2` in `package.json` | `npm@10.5.0` in the default shell: unsupported |
| npm engine behavior | `.npmrc` has `engine-strict=true` | `npm ci` rejects the unsupported pair with `EBADENGINE` |
| Additional installed runtime | Any Node version satisfying `>=20.19.4` is allowed | Node `22.23.1` with npm `10.9.8`; clean install passed, exact npm pin did not |
| Lockfiles | Root, API and mobile lockfiles; all lockfile version 3 | Present and unchanged |

`npm run preflight` now validates both Node.js and the package-manager identity declared by the
root package. The exact Node `20.19.4` and npm `10.8.2` pair is not installed on the measurement
machine, so the exact local policy pass remains pending.

## Verification matrix

| Check | Result | Evidence |
| --- | --- | --- |
| Runtime preflight on default shell | Expected fail | Node `20.12.1`, npm `10.5.0`; both mismatches reported |
| Runtime gate tests | PASS | `4/4` cases in `npm run test:runtime` |
| Clean `npm ci` | PASS on supported Node, non-pinned npm | Temporary clean checkout under Node `22.23.1`/npm `10.9.8`; `1449` packages installed |
| Prisma Client generation | PASS in clean checkout | `npm run prisma:generate --workspace apps/api` |
| API build | PASS in clean checkout | `npm run build:api` after Prisma generation |
| API unit tests | PASS | `8` suites, `27/27` tests |
| API coverage | PASS against configured thresholds | Statements `50.79%`, branches `49.20%`, functions `47.25%`, lines `49.62%`; thresholds are `45%`, `40%`, `40%`, `45%` respectively |
| API mocked E2E | PASS | `15` passed, `2` skipped |
| API no-fix lint | FAIL — existing debt | `124` errors and `10` warnings; the current CI workflow does not run this gate |
| API real E2E / DB integration | NOT VERIFIED | `2` tests skipped without `DATABASE_URL`; local PostgreSQL image pull did not complete |
| Mobile Jest | PASS | `1` suite, `8/8` tests |
| Mobile TypeScript | PASS | `npx tsc --noEmit -p apps/mobile/tsconfig.json` |
| Environment safety | PASS | `npm run check:env` |
| Figma governance | PASS | `4/4` tests |
| Knowledge graph | PASS | `203` indexed files, `36` nodes, `40` local Wiki pages |
| Mobile/API contract smoke | SKIPPED | `TEST_API_BASE_URL` was not configured |
| Migration file/schema check | PASS | Prisma schema valid and migration files present; no live database applied |

The clean-checkout run used the documented CI ordering: install, runtime tests, Prisma generation,
API build, API coverage, mocked E2E, mobile tests and mobile typecheck. It did not claim a real DB
or exact pinned npm result.

A separate temporary checkout also completed the standard CI-style `npm ci` without
`--ignore-scripts` under Node `22.23.1`/npm `10.9.8`.

The default-shell coverage snapshot above was produced with Node `20.12.1`/npm `10.5.0` after the
test command itself completed; that shell is unsupported and preflight fails. The clean supported
Node `22.23.1` run also passed all `27/27` tests and thresholds, with statements `50.79%`, branches
`46.18%`, functions `47.25%` and lines `49.62%`. The branch difference is retained as evidence
that the exact pinned runtime must be used before treating coverage as a stable release metric.

## Synthetic API latency

The only available local latency sample is a synthetic in-process Nest HTTP probe for `GET /health`
with no database and no external network. It used 100 requests under Node `22.23.1`:

| Endpoint | Samples | P50 | P95 | P99 | Max | Database |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `GET /health` | 100 | 0.649 ms | 1.621 ms | 2.940 ms | 11.933 ms | No |

Recommendation, authenticated, database-backed and end-to-end API latency is **not measured**.
The target non-AI recommendation budget is P95 `<500 ms` and P99 `<1 s`; this health probe is not
evidence against that target.

## Current application behavior

### API

- `GET /` returns `Hello World!`.
- `GET /health` returns `status`, `service` and an ISO timestamp.
- `/auth/register`, `/auth/login` and `/auth/logout` use the current bearer-session flow.
- `/dishes` list/detail/create/update/archive/unarchive routes are protected by bearer auth and
  enforce creator ownership for mutations. Legacy list requests return an array; requests using
  search, page or limit return a paginated object.
- Public `GET /random` is stateless. Authenticated `POST /random/next` applies the current cooldown
  history and persists `DishHistory`.
- The current randomizer loads approved, non-archived dishes, optionally filters by `dishType`,
  uses `Math.random`, avoids recent selections when possible, and exposes fallback metadata when
  the cooldown must be relaxed.
- The API has no `/v1` prefix and has no persisted recommendation session or 1–3-result exposure
  contract in the current flow.

### Mobile

- `App.tsx` owns the current `Random` and `Manage` modes and most orchestration.
- The Random flow opens a filter sheet, calls public `GET /random`, shows loading/error states and
  presents one dish in a result modal.
- Session tokens are stored in Expo SecureStore. Mobile API responses are currently TypeScript-cast
  rather than runtime-parsed through the shared contracts package.
- Manage supports login/register, dish list/detail, create/edit/archive/unarchive, ownership-aware
  actions and empty/error states.
- There is no current recommendation session, exposure, acceptance/rejection lifecycle, analytics
  SDK, Sentry integration, mobile binary E2E or offline product-state implementation.
- The current theme remains the legacy large orange/cream StyleSheet. Foundation v1 is target work,
  not current mobile adoption.

## Database, deployment and recovery

- PostgreSQL 16 is the local and CI baseline. Local Compose uses a named `postgres_data` volume.
- Prisma currently owns users, sessions, dishes, ingredients, steps, add-on groups/options, history
  and image records across six migrations plus the migration lock.
- Production deploys the API image to an Oracle VM and runs `prisma migrate deploy` during API
  startup against the externally injected `DATABASE_URL`.
- No repository backup schedule, dump/upload process, retention policy, restore command, restore
  rehearsal or restore-time measurement was found.
- No local database was available for this snapshot. Real E2E, migration application against a live
  database, API data-backed latency and recovery time therefore remain **not verified**.

## CI and clean-checkout changes in this package

- CI now runs `npm run preflight` in the API, mobile and app/API contract jobs before install.
- The API build and test lifecycle now builds `packages/contracts` before API build, unit/coverage
  tests and mocked E2E. This closes the clean-checkout dependency on ignored contract `dist` output.
- `npm run test:runtime` covers the accepted runtime, old Node, wrong npm and missing package-manager
  identity cases.
- CI still does not run API lint, contract typecheck as a separate gate, mobile device/binary E2E,
  load tests, security scanning or database backup/restore rehearsal.

## Outstanding work at the August snapshot

1. Install and rerun the exact Node `20.19.4` + npm `10.8.2` pair, including `npm ci` in a clean
   checkout and the documented local verification commands.
2. Make PostgreSQL 16 available, apply migrations to a disposable database and run real E2E plus
   the mobile/API live contract smoke.
3. Add a non-production backup and restore rehearsal with measured restore time and a forward-fix
   migration check.
4. Capture database-backed API latency percentiles using a versioned command and fixture set.
5. Reconcile CI’s missing lint, security, load, mobile binary and recovery gates before the Stage 3
   engineering acceptance is signed.

## Stage 3.1 acceptance contract (2026-12-21)

Run setup from a clean checkout with Node 20.19.4 and npm 10.8.2. Install the root
lockfile, generate Prisma Client and build contracts before running lint and tests. A bad
runtime must fail before installation. The no-fix API lint gate allows zero errors and
warnings. Keep existing HTTP payloads and status codes compatible. Unexpected bootstrap
failures must exit unsuccessfully. Object-valued HTTP error messages must fall back to the
exception message. Request logs must omit queries, authentication and bodies.

Database reset is permitted only for a deliberately disposable local PostgreSQL database.
Seed and real E2E must fail before constructing a client unless RANDOMEAL_DISPOSABLE_DB=1,
the environment is test or development, the host is loopback, the database is randomeal_test
or randomeal_test_<suffix>, and the only optional query parameter is schema=public.
Never infer consent from the database name or CI alone. The mocked suite must never select
real DB tests. Require the live contract check to have a loopback HTTP(S) origin and explicit
disposable opt-in before it can register a synthetic account. Missing infrastructure must
fail a required job. These rules apply to tests and fixture loading, leaving normal deployment
and additive migrations unchanged. Check the CI fixture isolation, E2E suite partition,
runtime checks, API lint, content integrity, mobile typecheck and contract smoke in CI.

## December verification

On 2026-12-21 the Stage 3.1 checks ran in a separate source copy without installed
dependencies, generated contracts or Prisma Client from the working directory.
`npm run setup` used Node 20.19.4 and npm 10.8.2. It installed 1,449 packages from the
existing lockfile, generated the client and built the shared contracts. The default shell
on the measurement machine still requires switching runtimes. See the
[setup and test commands](../README.md#test-matrix).

| Local check | Result |
| --- | --- |
| Runtime and fixture guard | 9 passed. Missing opt-in, wrong database names, remote targets and missing API origins fail closed. |
| API | No-fix ESLint passed with zero warnings. API build and TypeScript including tests passed. |
| API coverage | 29 unit tests passed. Statements 54.15%, branches 48.73%, functions 48.38%, lines 52.85%. |
| PostgreSQL 16 Alpine | All six migrations applied on a fresh temporary volume. Schema current. 15 mocked tests and two separate real database E2E tests passed. |
| Content | 11 offline tests and one database export rehearsal passed. Unchanged exports matched. A same-ID step edit changed the audit digest. |
| Mobile | 13 Jest tests, no-emit TypeScript and live API contract smoke passed. Synthetic events only. |
| Repository | Environment check, Figma guard and four tests, ten knowledge tests and local manifest validation passed. |

The CI workflow runs all three jobs with the pinned runtime, two independent disposable
PostgreSQL services and a separate contract fixture. Set the three checks **API Build and
Tests**, **Mobile Tests and Typecheck** and **App <-> API Contract** as required after
the first hosted run. Repository settings were left unchanged. CODEOWNERS uses the repository
owner as the default reviewer. Review that assignment and the weekly npm and Actions
Dependabot policy before merge.

Before dependency remediation the root lockfile produced 77 npm audit findings including five critical. With
`npm audit --omit=dev` the result was 51 (one low, 26 moderate, 20 high, four critical).
The four critical transitive packages were `cross-spawn`, `proxy-addr`, `shell-quote`
and `tar`. Triage the dependency paths and verify compatible upgrades separately.
Severity is registry metadata. Runtime reachability has not been assessed.

Pending evidence includes a hosted run on the submitted revision, branch enforcement,
representative device and load measurements, backup retention and recovery rehearsal.
A disposable fixture proves the export workflow only. The actual catalog, human review and
coverage gate remain separate. [Mobile event QA](product/analytics.md#using-the-mobile-adapter)
documents the opt-in setup and remaining vendor work. No D0 product choice was made here.

## Critical dependency remediation

Keep the existing direct dependency ranges and supported runtime. Resolve all critical
npm advisories in the full root install and in its production subset. Keep matching
transitive versions in the two legacy app lockfiles. Use the root lockfile for workspace
installation. No API, database, mobile behavior or migration changes are required.

The regression gate is `npm audit --audit-level=critical` against the entire workspace.
Run it after a locked install in CI. A critical finding or registry failure must fail the
job. Also run `npm audit --omit=dev --audit-level=critical` when validating the production
subset. Findings below the threshold remain visible for separate triage. Verify API build,
mobile typechecking, the database integration suite and the app contract with these versions.

On 2026-12-21, npm 10.8.2 resolved only five transitive packages within their existing
ranges. No direct requirements, lifecycle scripts or overrides changed for this fix.

| Package | Previous | Installed |
| --- | --- | --- |
| cross-spawn | 7.0.6 | 7.1.2 |
| handlebars | 4.7.9 | 4.7.10 |
| proxy-addr | 2.0.7 | 2.0.8 |
| shell-quote | 1.8.3 | 1.12.0 |
| tar | 7.5.15 | 7.5.24 |

After a clean install the full audit returned zero critical, 23 high, 49 moderate and
one low finding. With dev dependencies omitted it returned zero critical, 21 high,
26 moderate and one low. Both legacy lock snapshots were separately audited using
their recorded root manifests and returned zero critical. Use the workspace root
for normal installation because the application snapshots predate current workspace
links. The 7.x line of tar retains high findings. Assess the parent dependency's
support for tar 8 before a major upgrade. Counts are specific to the audit date.
