# Stage 3 Engineering Baseline

Status: **partial — local evidence captured, exact runtime and database evidence pending**

Snapshot date: **2026-08-26**

Source checkout: `codex/stage-0-full-flow-v2`, baseline revision `30b565126330373eb0549c9b968a2492b35a0c63`

This document records the before-state for Stage 3. The engineering package adds runtime gates,
contract build ordering and CI checks only. It does not change the mobile flow, API behavior,
database schema or stored data.

## Runtime policy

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

## Remaining actions before declaring P0-02 complete

1. Install and rerun the exact Node `20.19.4` + npm `10.8.2` pair, including `npm ci` in a clean
   checkout and the documented local verification commands.
2. Make PostgreSQL 16 available, apply migrations to a disposable database and run real E2E plus
   the mobile/API live contract smoke.
3. Add a non-production backup and restore rehearsal with measured restore time and a forward-fix
   migration check.
4. Capture database-backed API latency percentiles using a versioned command and fixture set.
5. Reconcile CI’s missing lint, security, load, mobile binary and recovery gates before the Stage 3
   engineering acceptance is signed.
