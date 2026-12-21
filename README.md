# Food Randomizer Monorepo Blueprint

> Productization source of truth: [`docs/product/README.md`](docs/product/README.md).

AI-ready cross-platform architecture for a Food Randomizer app (iOS + Android) with:
- Random dish selection with cooldown rules
- Structured recipe storage
- AI generation of new dishes
- AI ingredient/step inference
- AI image-based dish recognition

## Stack
- Mobile: React Native + Expo + TypeScript
- API: Node.js + NestJS + TypeScript
- DB: PostgreSQL + Prisma
- Containerization: Docker + Compose
- Shared contracts: TypeScript + Zod

## Repo Layout
- `apps/mobile`: React Native app (frontend)
- `apps/api`: NestJS API (backend)
- `packages/contracts`: Shared DTOs/schemas
- `docs`: architecture and deployment docs
- `scripts`: deployment/bootstrap scripts

This layout is intentionally split-ready. We keep one repo now, but `apps/mobile` and `apps/api` can be moved into separate repos later with minimal changes.

## Environment Strategy
### Mobile
- `apps/mobile/.env.dev`
- `apps/mobile/.env.prod`

Key variable:
- `EXPO_PUBLIC_API_BASE_URL`
- `EXPO_PUBLIC_ALLOW_CLEARTEXT_HTTP`

### API
- `apps/api/.env.dev`
- `apps/api/.env.prod`

Key variables:
- `PORT`
- `DATABASE_URL`
- `CORS_ORIGINS` (comma-separated)

## Local Development
Prerequisite: Node.js `20.19.4` or newer and npm `10.8.2`. The repository pins the runtime
baseline in `.nvmrc` and `package.json`.
From the root of a clean checkout run the following commands. `npm run setup` checks
the runtime first, installs the locked dependencies, generates Prisma Client and builds
the shared contracts. It leaves the database untouched.

```bash
nvm use
npm run setup
npm run lint
npm run test:runtime
npm run test:content
```

Use a separate disposable test database for fixture loading and integration tests.
The development database started by Compose is persistent.

1. Start DB
```bash
npm run dev:db
```

2. Start API
```bash
npm run dev:api
```

3. Start mobile
```bash
npm run dev:mobile
```

## Production Deploy (Oracle-ready)
- Build/deploy API container:
```bash
npm run deploy:api
```

- Full Oracle setup guide:
`docs/deployment-oracle.md`

- HTTPS reverse-proxy setup (Nginx + Let's Encrypt):
`docs/https-nginx-letsencrypt.md`

## Verification
- Health endpoint: `GET /health`
- API tests:
```bash
npm run test:api
```

## Test Matrix
- Unit tests (API + mobile):
```bash
npm run test:unit
```

- Integration tests and export rehearsal clear fixture data. Run these commands in a
  dedicated shell. Use a free loopback port, a new container and synthetic secrets only.
  The test commands refuse the normal Compose database and remote hosts.

```bash
docker run --rm -d --name randomeal-test --tmpfs /var/lib/postgresql/data \
  -p 127.0.0.1:55432:5432 -e POSTGRES_USER=fixture -e POSTGRES_PASSWORD=fixture \
  -e POSTGRES_DB=randomeal_test postgres:16-alpine
until docker exec randomeal-test pg_isready -U fixture -d randomeal_test; do sleep 1; done
export DATABASE_URL='postgresql://fixture:fixture@127.0.0.1:55432/randomeal_test?schema=public'
export NODE_ENV=test RANDOMEAL_DISPOSABLE_DB=1 SESSION_SECRET=local-test-only
npm run migrate:deploy
npm run test:integration
npm run seed:api
```

- Critical-path e2e (API endpoint flow):
```bash
npm run test:e2e:critical
```

- The live mobile contract check registers a synthetic account. In the same test shell,
  run the compiled API against the disposable database. Stop both after the tests.

```bash
npm run build:api
PORT=3100 node apps/api/dist/apps/api/src/main.js &
api_pid=$!
export TEST_API_BASE_URL=http://127.0.0.1:3100
curl --retry 10 --retry-connrefused --retry-delay 1 -fsS "$TEST_API_BASE_URL/health" && npm run test:contract:mobile-api
kill "$api_pid"
docker stop randomeal-test
unset TEST_API_BASE_URL NODE_ENV RANDOMEAL_DISPOSABLE_DB SESSION_SECRET DATABASE_URL
```

- Headless and background runs require the same test environment and a running test API.
  Run them before the cleanup commands above. The real suite resets the database.

- Full headless suite:
```bash
npm run test:headless
```

- Full suite in background (logs to `/tmp/food-randomizer-tests.log`):
```bash
npm run test:background
```

- Headful mobile mode for emulator-visible test sessions:
```bash
npm run test:headful:mobile
```
