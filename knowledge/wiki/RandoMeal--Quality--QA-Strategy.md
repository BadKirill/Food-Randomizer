# QA, security, and release gates

Current Jest and E2E suites plus target contract, Testcontainers, Maestro, accessibility, load, security, migration, analytics, and release acceptance gates.

Status: **mixed**
Authority: **accepted-quality-design-plus-current-tests**

## Rules and patterns

- Run narrow affected tests before full relevant workspace checks.
- Current CI covers API build, unit coverage, mocked and real E2E, mobile Jest and typecheck, and a live contract smoke.
- Target release gates add deterministic recommendations, migration/backfill, analytics integrity, accessibility, Maestro, k6, ZAP, and store-build checks.
- Historical test counts and skipped smoke tests are not release evidence.

## Source coverage

- `apps/api/src/app.controller.spec.ts` — 3 indexed sections: AppController, root, should return . Sections: apps/api/src/app.controller.spec.ts (L1–23); AppController (L5–16); root (L17–17); should return  (L18–23)
- `apps/api/src/common/auth-rate-limit.guard.spec.ts` — 2 indexed sections: AuthRateLimitGuard, blocks repeated login attempts from the same IP. Sections: apps/api/src/common/auth-rate-limit.guard.spec.ts (L1–29); AuthRateLimitGuard (L4–10); blocks repeated login attempts from the same IP (L11–29)
- `apps/api/src/common/auth.guard.spec.ts` — 2 indexed sections: AuthGuard, attaches authUser and authSessionId to request. Sections: apps/api/src/common/auth.guard.spec.ts (L1–49); AuthGuard (L5–32); attaches authUser and authSessionId to request (L33–49)
- `apps/api/src/common/request-logger.middleware.spec.ts` — 1 indexed section: logs request timing without query parameters or credentials. Sections: apps/api/src/common/request-logger.middleware.spec.ts (L1–24); logs request timing without query parameters or credentials (L6–24)
- `apps/api/src/common/zod-exception.filter.spec.ts` — 4 indexed sections: ZodExceptionFilter, does not stringify untrusted error objects, returns readable validation details, recognizes Zod-like errors from shared package copies. Sections: apps/api/src/common/zod-exception.filter.spec.ts (L1–61); ZodExceptionFilter (L5–5); does not stringify untrusted error objects (L6–18); returns readable validation details (L19–40); recognizes Zod-like errors from shared package copies (L41–61)
- `apps/api/src/modules/auth/auth.service.spec.ts` — 7 indexed sections: AuthService, register creates lowercase email user and returns session token, login rejects invalid credentials, register returns readable conflict for existing email, getSessionFromBearerHeader rejects missing bearer token, …. Sections: apps/api/src/modules/auth/auth.service.spec.ts (L1–132); AuthService (L6–35); register creates lowercase email user and returns session token (L36–59); login rejects invalid credentials (L60–67); register returns readable conflict for existing email (L68–80); getSessionFromBearerHeader rejects missing bearer token (L81–90); getSessionFromBearerHeader rejects unknown, revoked, and expired sessions (L91–117); getSessionFromBearerHeader returns active session (L118–132)
- `apps/api/src/modules/dishes/dishes.controller.spec.ts` — 7 indexed sections: DishesController ownership enforcement, passes authenticated user id when creating a dish, uses paginated repository listing when page/search is requested, returns forbidden when updating dish owned by another user, returns forbidden when archiving dish owned by another user, …. Sections: apps/api/src/modules/dishes/dishes.controller.spec.ts (L1–148); DishesController ownership enforcement (L5–26); passes authenticated user id when creating a dish (L27–55); uses paginated repository listing when page/search is requested (L56–75); returns forbidden when updating dish owned by another user (L76–96); returns forbidden when archiving dish owned by another user (L97–113); returns forbidden when unarchiving dish owned by another user (L114–130); returns forbidden when unarchiving legacy dish without creator (L131–148)
- `apps/api/src/modules/dishes/dishes.repository.spec.ts` — 6 indexed sections: DishesRepository, does not update when dish is missing, does not update when user is not owner, does not update when dish has no creator, archives only owner dishes, …. Sections: apps/api/src/modules/dishes/dishes.repository.spec.ts (L1–120); DishesRepository (L4–49); does not update when dish is missing (L50–59); does not update when user is not owner (L60–72); does not update when dish has no creator (L73–82); archives only owner dishes (L83–104); unarchives only archived dishes owned by user (L105–120)
- `apps/api/src/modules/randomizer/randomizer.service.spec.ts` — 6 indexed sections: RandomizerService, throws 404 when no dishes are available, avoids selecting the immediately previous dish, relaxes cooldown when needed and exposes meta about fallback, getNextForUser persists selection history with click index, …. Sections: apps/api/src/modules/randomizer/randomizer.service.spec.ts (L1–176); RandomizerService (L6–26); throws 404 when no dishes are available (L27–36); avoids selecting the immediately previous dish (L37–69); relaxes cooldown when needed and exposes meta about fallback (L70–105); getNextForUser persists selection history with click index (L106–147); getRandom returns a dish without reading or writing user history (L148–176)
- `apps/api/test/app.e2e-spec.ts` — 16 indexed sections: API endpoints (e2e), GET / returns hello world, GET /dishes filters by dishType, GET /dishes supports archived filter, GET /dishes supports pagination and search, …. Sections: apps/api/test/app.e2e-spec.ts (L1–429); API endpoints (e2e) (L19–201); GET / returns hello world (L202–208); GET /dishes filters by dishType (L209–223); GET /dishes supports archived filter (L224–234); GET /dishes supports pagination and search (L235–264); returns readable validation errors (L265–281); POST /dishes rejects missing auth token (L282–293)
- `apps/api/test/app.real.e2e-spec.ts` — 3 indexed sections: API real e2e (api -> db -> api), register -> create dish -> list -> random -> archive -> unarchive critical path, enforces ownership: another user cannot archive dish. Sections: apps/api/test/app.real.e2e-spec.ts (L1–151); API real e2e (api -> db -> api) (L13–46); register -> create dish -> list -> random -> archive -> unarchive critical path (L47–116); enforces ownership: another user cannot archive dish (L117–151)
- `apps/api/test/jest-e2e.json` — 6 indexed sections: moduleFileExtensions, rootDir, testEnvironment, testRegex, moduleNameMapper, …. Sections: apps/api/test/jest-e2e.json (L1–13); moduleFileExtensions (L2–2); rootDir (L3–3); testEnvironment (L4–4); testRegex (L5–5); moduleNameMapper (L6–8); transform (L9–13)
- `apps/api/test/jest-real-e2e.json` — 5 indexed sections: moduleFileExtensions, rootDir, testRegex, transform, testEnvironment. Sections: apps/api/test/jest-real-e2e.json (L1–10); moduleFileExtensions (L2–2); rootDir (L3–3); testRegex (L4–4); transform (L5–7); testEnvironment (L8–10)
- `apps/api/test/mocks/contracts.ts` — 1 indexed section: RandomNextRequestSchema. Sections: apps/api/test/mocks/contracts.ts (L1–7); RandomNextRequestSchema (L3–7)
- `apps/mobile/App.test.tsx` — 13 indexed sections: createJsonResponse, recordingSession, Mobile MVP flows, records auto-display only on modal show and never includes private dish or filter data, sends public random request with dishType filter when selected, …. Sections: apps/mobile/App.test.tsx (L1–398); createJsonResponse (L20–28); recordingSession (L29–39); Mobile MVP flows (L40–48); records auto-display only on modal show and never includes private dish or filter data (L49–72); sends public random request with dishType filter when selected (L73–114); observes successful registration and creation without exposing the form (L115–139); restores a valid stored session (L140–154)
- `apps/mobile/jest.config.js` — javascript file jest.config.js. Sections: apps/mobile/jest.config.js (L1–9)
- `apps/mobile/jest.setup.ts` — typescript file jest.setup.ts. Sections: apps/mobile/jest.setup.ts (L1–2)
- `docs/product/quality-and-design.md` — 14 indexed sections: Design and quality operating model, 1. Design workflow, Foundation v1, Core Design System v1, Decision flow concept 01, …. Sections: docs/product/quality-and-design.md (L1–305); Design and quality operating model (L1–305); 1. Design workflow (L3–170); Foundation v1 (L60–100); Core Design System v1 (L101–111); Decision flow concept 01 (L112–129); Client flow skeleton (L130–149); P0 mobile wireframes pass 01 (L150–170)

## Graph relations

- Depends on: [Product strategy and discovery gates](RandoMeal--Product--Strategy), [Continuous integration and test runners](RandoMeal--Delivery--CI)
- Related: [Analytics and measurement plan](RandoMeal--Analytics--Measurement), [Design system and product quality](RandoMeal--Design--System-and-Quality)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`qa` · `tests` · `jest` · `e2e` · `maestro` · `security` · `тесты` · `качество`
