# Current mobile API and authentication

Direct fetch client, API URL configuration, manual DTO types, error formatting, and SecureStore-backed bearer session hook.

Status: **current**
Authority: **current-code**

## Rules and patterns

- Credentials belong in SecureStore and must not move to AsyncStorage.
- Current responses are TypeScript-cast without shared runtime parsing.
- The mobile package does not currently depend on the contracts workspace.
- TanStack Query, offline persistence, retry policy, and Sentry are target-only.

## Source coverage

- `apps/mobile/.env.example` — 2 indexed sections: EXPO_PUBLIC_API_BASE_URL, EXPO_PUBLIC_DEFAULT_LOGIN_EMAIL. Sections: apps/mobile/.env.example (L1–3); EXPO_PUBLIC_API_BASE_URL (L1–1); EXPO_PUBLIC_DEFAULT_LOGIN_EMAIL (L2–3)
- `apps/mobile/src/api/index.ts` — 14 indexed sections: parseApiError, ApiError, readJson, formatClientError, login, …. Sections: apps/mobile/src/api/index.ts (L1–128); parseApiError (L4–15); ApiError (L16–21); readJson (L22–29); formatClientError (L30–39); login (L40–48); register (L49–57); logout (L58–64)
- `apps/mobile/src/config/api.ts` — 2 indexed sections: API_BASE_URL, DEFAULT_LOGIN_EMAIL. Sections: apps/mobile/src/config/api.ts (L1–18); API_BASE_URL (L15–15); DEFAULT_LOGIN_EMAIL (L16–18)
- `apps/mobile/src/hooks/useAuthSession.ts` — 5 indexed sections: isStoredSessionUsable, useAuthSession, applySessionState, storeSession, forgetSession. Sections: apps/mobile/src/hooks/useAuthSession.ts (L1–76); isStoredSessionUsable (L8–11); useAuthSession (L12–38); applySessionState (L39–46); storeSession (L47–51); forgetSession (L52–76)

## Graph relations

- Depends on: [Current mobile shell](RandoMeal--Mobile--Current-Shell), [Current authentication and sessions](RandoMeal--Backend--Auth-Sessions)
- Related: [Legacy shared contracts](RandoMeal--Contracts--Legacy), [Current legacy API surface](RandoMeal--API--Current-Legacy-Surface)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`mobile api` · `fetch` · `securestore` · `auth hook` · `client` · `мобильный api`
