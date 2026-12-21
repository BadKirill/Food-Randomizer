# Recipe source research and coverage matrix

Layered recipe-source strategy for broad cuisine and meal-form coverage, with record-level licensing, provenance, safety, media, and existing-label rules.

Status: **current-with-review-gate**
Authority: **current-source-research-and-provenance-policy**

## Rules and patterns

- No single source is assumed to cover all cuisines, meal forms, dietary claims, historical periods, or drinks; use layered source intake.
- Repository-level licenses do not automatically license every recipe record, adapted text, image, video, logo, or third-party link.
- Every imported record retains a source URL or stable ID, retrieval/revision or content hash, record-level license evidence, attribution data, and share-alike status where applicable.
- Map only explicit or human-verified diet claims to existing usual, vegetarian, and vegan labels; keep cuisine, culture, meal form, beverage, and source categories separate.
- Use USDA FoodData Central only as CC0 nutrition and ingredient enrichment, not as a recipe-text corpus.
- Treat TheMealDB and Recipe API as contract/runtime candidates, not as permission for bulk standalone caching under a free or restricted tier.
- All new source candidates remain subject to migrate, fix, verify_human, or exclude disposition before publication.

## Source coverage

- `data/content-audit/source-registry.json` — json file source-registry.json. Sections: data/content-audit/source-registry.json (L1–195)
- `data/content-audit/source-research.json` — 6 indexed sections: research_date, purpose, coverage_policy, priority_bands, sources, …. Sections: data/content-audit/source-research.json (L1–172); research_date (L2–2); purpose (L3–3); coverage_policy (L4–11); priority_bands (L12–19); sources (L20–161); recommended_intake_order (L162–172)
- `docs/recipe-source-research.md` — 12 indexed sections: Recipe source research, Decision, Coverage map, License and provenance gates, Existing label policy, …. Sections: docs/recipe-source-research.md (L1–127); Recipe source research (L1–127); Decision (L7–29); Coverage map (L30–42); License and provenance gates (L43–54); Existing label policy (L55–65); Source decisions (L66–97); Use now (L68–77)

## Graph relations

- Depends on: [Stage 3 content audit and licensed intake](RandoMeal--Data--Content-Audit-Stage-3), [Seed and legacy content](RandoMeal--Data--Seed-Content), [Target product data model](RandoMeal--Data--Target-Model)
- Related: [Product strategy and discovery gates](RandoMeal--Product--Strategy), [QA, security, and release gates](RandoMeal--Quality--QA-Strategy)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`recipe sources` · `coverage` · `provenance` · `licenses` · `content intake` · `источники рецептов` · `покрытие`
