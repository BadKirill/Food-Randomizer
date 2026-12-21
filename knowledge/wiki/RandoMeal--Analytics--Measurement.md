# Analytics and measurement plan

Actor identity, event ownership, recommendation funnel, experiment dimensions, decision metrics, dashboards, privacy controls, outbox delivery, and observability boundaries.

Status: **target**
Authority: **accepted-analytics-design**

## Rules and patterns

- Measure decision success and time to start cooking rather than catalog engagement.
- For Hybrid, report primary acceptance and alternative rescue separately by typed tradeoff code, with time-to-decision and abandonment guardrails.
- Server owns durable recommendation, exposure, acceptance, rejection, cooking, entitlement, and delivery events.
- Client owns presentation and interaction UX events with stable actor and session correlation.
- Do not send allergy details, sensitive free text, credentials, prompts, or raw model responses to analytics.
- Stage 0 Figma analytics annotations describe intended production instrumentation and do not claim that event delivery is implemented.
- Maze Stage 0 evidence combines observed prototype goal success, direct and indirect paths, time, misclicks and abandonment with five-point confidence and stated cooking intent; stated format preference cannot decide the gate alone.
- The adaptive v4 task can compare interaction paths across serving limit, priority, time, first ingredient anchor, additional ingredient selections, Back revisions, skip, primary and alternative behavior, but Figma variables are private simulation state and do not replace production typed analytics.
- Legacy MVP measurement is opt-in per session. One request ID correlates each accepted pick with actual modal display. Automatic recipe opening never establishes acceptance or cooking intent.
- Use stable envelope IDs on in-memory retry. Separate client observations from server outcomes. Do not export dish data or diet selections. QA counts distinct requests by app version and environment. Vendor delivery and real cohorts remain pending.

## Source coverage

- `apps/mobile/App.test.tsx` — 13 indexed sections: createJsonResponse, recordingSession, Mobile MVP flows, records auto-display only on modal show and never includes private dish or filter data, sends public random request with dishType filter when selected, …. Sections: apps/mobile/App.test.tsx (L1–398); createJsonResponse (L20–28); recordingSession (L29–39); Mobile MVP flows (L40–48); records auto-display only on modal show and never includes private dish or filter data (L49–72); sends public random request with dishType filter when selected (L73–114); observes successful registration and creation without exposing the form (L115–139); restores a valid stored session (L140–154)
- `apps/mobile/App.tsx` — 28 indexed sections: PendingDishAction, App, animateRandomPressed, handleRandomPressIn, handleRandomPressOut, …. Sections: apps/mobile/App.tsx (L1–651); PendingDishAction (L16–17); App (L18–78); animateRandomPressed (L79–93); handleRandomPressIn (L94–99); handleRandomPressOut (L100–105); fetchRandomDish (L106–127); fetchDishes (L128–150)
- `apps/mobile/src/analytics.test.ts` — 4 indexed sections: fixture, counts one actual display per request, preserves both names and excludes intent, retries offline delivery with the same ID, reports losses and keeps errors independent, does not emit invalid identities, private version fields or a display after close. Sections: apps/mobile/src/analytics.test.ts (L1–82); fixture (L4–15); counts one actual display per request, preserves both names and excludes intent (L16–47); retries offline delivery with the same ID, reports losses and keeps errors independent (L48–66); does not emit invalid identities, private version fields or a display after close (L67–82)
- `apps/mobile/src/analytics.ts` — 15 indexed sections: Event, Failure, Report, Collection, isValid, …. Sections: apps/mobile/src/analytics.ts (L1–202); Event (L4–4); Failure (L5–5); Report (L6–7); Collection (L8–19); isValid (L20–25); createMvpAnalytics (L26–35); deliver (L36–47)
- `apps/mobile/src/api/index.ts` — 14 indexed sections: parseApiError, ApiError, readJson, formatClientError, login, …. Sections: apps/mobile/src/api/index.ts (L1–128); parseApiError (L4–15); ApiError (L16–21); readJson (L22–29); formatClientError (L30–39); login (L40–48); register (L49–57); logout (L58–64)
- `apps/mobile/src/components/DishModal.tsx` — 7 indexed sections: DishDetailsBlock, formatDishDate, ConfirmDishActionModal, DishModal, DishModalScreen, …. Sections: apps/mobile/src/components/DishModal.tsx (L1–205); DishDetailsBlock (L6–40); formatDishDate (L41–46); ConfirmDishActionModal (L47–91); DishModal (L92–107); DishModalScreen (L108–140); SelectedDishModalProps (L141–152); SelectedDishModal (L153–205)
- `docs/product/analytics.md` — 19 indexed sections: Analytics and measurement plan, 1. Tooling decision, 2. Identity, 3. Event ownership, 4. Naming and schema rules, …. Sections: docs/product/analytics.md (L1–272); Analytics and measurement plan (L1–272); 1. Tooling decision (L3–13); 2. Identity (L14–33); 3. Event ownership (L34–45); 4. Naming and schema rules (L46–54); 5. Tracking plan (L55–121); Activation and recommendation (L57–76)
- `docs/product/stage-0-maze-study.md` — 14 indexed sections: Stage 0 Maze study, Links and ownership, Research decision, V6 live contract, Participant flow, …. Sections: docs/product/stage-0-maze-study.md (L1–414); Stage 0 Maze study (L1–414); Links and ownership (L10–36); Research decision (L37–54); V6 live contract (L55–95); Participant flow (L96–139); Screener (L108–122); Context questions (L123–139)
- `docs/product/stage-0-research-prototype.md` — 15 indexed sections: Stage 0 research prototype handoff, Purpose, Canonical structure, Preserved v2 participant journey, Adaptive v4 participant journey, …. Sections: docs/product/stage-0-research-prototype.md (L1–460); Stage 0 research prototype handoff (L1–460); Purpose (L26–46); Canonical structure (L47–63); Preserved v2 participant journey (L64–84); Adaptive v4 participant journey (L85–117); Full-flow v5 comparison journeys (L118–143); Full-flow V6 comparison journeys (L144–178)
- `packages/contracts/src/product-v2.ts` — 31 indexed sections: ProductIdentityHeadersSchema, DietTypeSchema, MealTypeSchema, RecommendationGoalSchema, PantryModeSchema, …. Sections: packages/contracts/src/product-v2.ts (L1–293); ProductIdentityHeadersSchema (L8–15); DietTypeSchema (L16–16); MealTypeSchema (L17–17); RecommendationGoalSchema (L18–26); PantryModeSchema (L27–27); RecommendationPresentationModeSchema (L28–33); RecommendationContextSchema (L34–54)

## Graph relations

- Depends on: [Product strategy and discovery gates](RandoMeal--Product--Strategy), [Hybrid choice-cardinality evidence gate](RandoMeal--Product--Choice-Cardinality-Gate), [Target product data model](RandoMeal--Data--Target-Model)
- Related: [Product v2 contracts scaffold](RandoMeal--Contracts--Product-v2), [QA, security, and release gates](RandoMeal--Quality--QA-Strategy)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`analytics` · `posthog` · `events` · `metrics` · `funnel` · `experiment` · `аналитика` · `метрики`
