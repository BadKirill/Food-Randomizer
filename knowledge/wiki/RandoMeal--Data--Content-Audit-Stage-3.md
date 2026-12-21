# Stage 3 content audit and licensed intake

Non-destructive seed export, quality audit, consolidated source-aware dictionaries, separate ordered recipe steps, per-recipe disposition, and source snapshots for legacy seed, Wikibooks, Adam Bouhmad, ForkRecipe, and the MyPlate index with source and license metadata.

Status: **current-with-review-gate**
Authority: **current-repository-snapshot-and-source-provenance**

## Rules and patterns

- The seed export is a repository snapshot unless a live DATABASE_URL export is explicitly run.
- Export and collection are non-destructive; no recipe is automatically published or deleted.
- Unknown provenance, license, allergen, quantity, unit, nutrition, timing, and servings remain unknown.
- External candidates retain source URL or repository record URL, revision or commit, license, attribution, and share-alike metadata; media requires separate license review.
- Existing dishType labels remain usual, vegetarian, and vegan; source categories are preserved separately.
- Every recipe receives migrate, fix, verify_human, or exclude disposition before normalized publication.
- Adam Bouhmad historical records require historical safety, jurisdiction, source, and unit review; ForkRecipe ratio measurements require conversion before serving-based import.
- Compressed candidate snapshots may be stored as JSON Lines gzip artifacts when the full corpus would be too large for a practical plain JSON file.
- The consolidated audit must keep a separate ordered steps artifact for every recipe record; records unavailable under source licensing are marked not_collected rather than inferred.
- The un-suffixed dictionaries describe the legacy seed export; the -all dictionaries consolidate legacy and collected external recipe observations without publishing them.
- Live inventory requires a new absolute private output directory outside the checkout. Use a repeatable read-only transaction, omit owner and history data, hash image URLs and verify byte checksums separately from the snapshot digest.
- Compare normalized recipe content independently of row IDs. Blank steps do not count. The current consolidated audit has 57,831 full records, one missing instruction excluded and 1,072 uncollected index records. Unknown rights or safety prevent automatic migration.

## Source coverage

- `data/content-audit/all-recipe-audit.json` — json file all-recipe-audit.json. Sections: data/content-audit/all-recipe-audit.json (L1–2)
- `data/content-audit/all-recipe-steps-summary.json` — 19 indexed sections: generated_at, source_snapshot_hash, recipe_count, full_recipe_count, not_collected_recipe_count, …. Sections: data/content-audit/all-recipe-steps-summary.json (L1–145); generated_at (L2–2); source_snapshot_hash (L3–3); recipe_count (L4–4); full_recipe_count (L5–5); not_collected_recipe_count (L6–6); missing_step_recipe_count (L7–7); ingredient_occurrence_count (L8–8)
- `data/content-audit/all-recipe-steps.jsonl.gz` — text binary asset
- `data/content-audit/allergen-dictionary-all.json` — json file allergen-dictionary-all.json. Sections: data/content-audit/allergen-dictionary-all.json (L1–187)
- `data/content-audit/allergen-dictionary.json` — json file allergen-dictionary.json. Sections: data/content-audit/allergen-dictionary.json (L1–87)
- `data/content-audit/audit-summary.json` — 11 indexed sections: generated_at, export_mode, source_file, source_sha256, recipe_count, …. Sections: data/content-audit/audit-summary.json (L1–47); generated_at (L2–2); export_mode (L3–3); source_file (L4–4); source_sha256 (L5–5); recipe_count (L6–6); disposition_counts (L7–12); existing_label_counts (L13–15)
- `data/content-audit/category-dictionary-all.json` — json file category-dictionary-all.json. Sections: data/content-audit/category-dictionary-all.json (L1–203)
- `data/content-audit/category-dictionary.json` — json file category-dictionary.json. Sections: data/content-audit/category-dictionary.json (L1–105)
- `data/content-audit/data-quality-profile.json` — 9 indexed sections: grain, recipe_count, ingredient_count, add_on_count, step_count, …. Sections: data/content-audit/data-quality-profile.json (L1–59); grain (L2–2); recipe_count (L3–3); ingredient_count (L4–4); add_on_count (L5–5); step_count (L6–6); recipe_fields (L7–32); ingredient_fields (L33–46)
- `data/content-audit/duplicate-analysis.json` — 3 indexed sections: methods, duplicate_group_count, groups. Sections: data/content-audit/duplicate-analysis.json (L1–10); methods (L2–6); duplicate_group_count (L7–7); groups (L8–10)
- `data/content-audit/existing-dishes.json` — 4 indexed sections: generated_at, export_mode, destructive_operations, dishes. Sections: data/content-audit/existing-dishes.json (L1–5173); generated_at (L2–2); export_mode (L3–3); destructive_operations (L4–4); dishes (L5–5173)
- `data/content-audit/external-adam-recipe-candidates.jsonl.gz` — text binary asset
- `data/content-audit/external-adam-recipe-index.json` — json file external-adam-recipe-index.json. Sections: data/content-audit/external-adam-recipe-index.json (L1–2)
- `data/content-audit/external-adam-source-summary.json` — json file external-adam-source-summary.json. Sections: data/content-audit/external-adam-source-summary.json (L1–2)
- `data/content-audit/external-fooddata-central-ingredient-index.json` — json file external-fooddata-central-ingredient-index.json. Sections: data/content-audit/external-fooddata-central-ingredient-index.json (L1–2)
- `data/content-audit/external-fooddata-central-source-summary.json` — 10 indexed sections: generated_at, source, source_dataset_sha256, dataset_date, recipe_count, …. Sections: data/content-audit/external-fooddata-central-source-summary.json (L1–36); generated_at (L2–2); source (L3–12); source_dataset_sha256 (L13–13); dataset_date (L14–14); recipe_count (L15–15); ingredient_record_count (L16–16); duplicate_canonical_name_groups (L17–17)
- `data/content-audit/external-forkrecipe-recipe-candidates.json` — json file external-forkrecipe-recipe-candidates.json. Sections: data/content-audit/external-forkrecipe-recipe-candidates.json (L1–2)
- `data/content-audit/external-forkrecipe-recipe-index.json` — json file external-forkrecipe-recipe-index.json. Sections: data/content-audit/external-forkrecipe-recipe-index.json (L1–2)
- `data/content-audit/external-forkrecipe-source-summary.json` — json file external-forkrecipe-source-summary.json. Sections: data/content-audit/external-forkrecipe-source-summary.json (L1–2)
- `data/content-audit/external-myplate-food-recipe-index.json` — json file external-myplate-food-recipe-index.json. Sections: data/content-audit/external-myplate-food-recipe-index.json (L1–2)
- `data/content-audit/external-myplate-food-source-summary.json` — 12 indexed sections: generated_at, source, source_snapshot_sha256, claimed_recipe_count, indexed_recipe_count, …. Sections: data/content-audit/external-myplate-food-source-summary.json (L1–43); generated_at (L2–2); source (L3–11); source_snapshot_sha256 (L12–12); claimed_recipe_count (L13–13); indexed_recipe_count (L14–14); candidate_count (L15–15); existing_label_counts (L16–18)
- `data/content-audit/external-source-summary.json` — 13 indexed sections: generated_at, source, source_url, license, license_url, …. Sections: data/content-audit/external-source-summary.json (L1–25); generated_at (L2–2); source (L3–3); source_url (L4–4); license (L5–5); license_url (L6–6); text_import_rule (L7–7); recipe_count (L8–8)
- `data/content-audit/external-wikibooks-recipe-candidates.json` — json file external-wikibooks-recipe-candidates.json. Sections: data/content-audit/external-wikibooks-recipe-candidates.json (L1–2)
- `data/content-audit/external-wikibooks-recipe-index.json` — json file external-wikibooks-recipe-index.json. Sections: data/content-audit/external-wikibooks-recipe-index.json (L1–2)
- `data/content-audit/global-content-audit-summary.json` — 19 indexed sections: generated_at, source_snapshot_hash, recipe_count, full_recipe_count, not_collected_recipe_count, …. Sections: data/content-audit/global-content-audit-summary.json (L1–141); generated_at (L2–2); source_snapshot_hash (L3–3); recipe_count (L4–4); full_recipe_count (L5–5); not_collected_recipe_count (L6–6); missing_step_recipe_count (L7–7); ingredient_occurrence_count (L8–8)
- `data/content-audit/ingredient-dictionary-all.json` — json file ingredient-dictionary-all.json. Sections: data/content-audit/ingredient-dictionary-all.json (L1–2507397)
- `data/content-audit/ingredient-dictionary.json` — json file ingredient-dictionary.json. Sections: data/content-audit/ingredient-dictionary.json (L1–1780)
- `data/content-audit/recipe-audit.json` — json file recipe-audit.json. Sections: data/content-audit/recipe-audit.json (L1–1498)
- `data/content-audit/source-registry.json` — json file source-registry.json. Sections: data/content-audit/source-registry.json (L1–195)
- `data/content-audit/source-research.json` — 6 indexed sections: research_date, purpose, coverage_policy, priority_bands, sources, …. Sections: data/content-audit/source-research.json (L1–172); research_date (L2–2); purpose (L3–3); coverage_policy (L4–11); priority_bands (L12–19); sources (L20–161); recommended_intake_order (L162–172)
- `data/content-audit/unit-dictionary-all.json` — json file unit-dictionary-all.json. Sections: data/content-audit/unit-dictionary-all.json (L1–256)
- `data/content-audit/unit-dictionary.json` — json file unit-dictionary.json. Sections: data/content-audit/unit-dictionary.json (L1–87)
- `docs/content-audit-stage-3.md` — 9 indexed sections: Content audit and licensed recipe intake, Scope and safety boundary, Current catalog export, Existing seed findings, Reference dictionaries, …. Sections: docs/content-audit-stage-3.md (L1–218); Content audit and licensed recipe intake (L1–218); Scope and safety boundary (L7–17); Current catalog export (L18–43); Existing seed findings (L44–68); Reference dictionaries (L69–95); Licensed source intake (L96–171); Disposition contract (L172–185)
- `scripts/collect-open-recipe-sources.mjs` — 20 indexed sections: parseArguments, normalizeText, slugify, sha256, inferCategories, …. Sections: scripts/collect-open-recipe-sources.mjs (L1–508); parseArguments (L83–91); normalizeText (L92–95); slugify (L96–99); sha256 (L100–103); inferCategories (L104–114); findAllergens (L115–118); parseHistoricalIngredient (L119–156)
- `scripts/collect-usda-recipe-sources.mjs` — 11 indexed sections: parseArguments, normalizeText, slugify, sha256, inferCategories, …. Sections: scripts/collect-usda-recipe-sources.mjs (L1–237); parseArguments (L40–48); normalizeText (L49–52); slugify (L53–56); sha256 (L57–60); inferCategories (L61–65); parseJsonLd (L66–80); readZipJson (L81–91)
- `scripts/collect-wikibooks-recipes.mjs` — 15 indexed sections: parseArguments, normalizeText, sha256, pageUrl, cleanWikiText, …. Sections: scripts/collect-wikibooks-recipes.mjs (L1–317); parseArguments (L49–57); normalizeText (L58–61); sha256 (L62–65); pageUrl (L66–69); cleanWikiText (L70–84); getSections (L85–100); parseAmount (L101–105)
- `scripts/consolidate-content-audit.mjs` — 18 indexed sections: normalizeText, canonicalKey, humanLabel, snapshotDigest, readJson, …. Sections: scripts/consolidate-content-audit.mjs (L1–412); normalizeText (L13–16); canonicalKey (L17–20); humanLabel (L21–24); snapshotDigest (L25–32); readJson (L33–53); createJsonlGzipWriter (L54–68); inspectSteps (L69–74)
- `scripts/content-audit.mjs` — 26 indexed sections: parseArguments, normalizeText, slugify, sha256, parseSeedDishes, …. Sections: scripts/content-audit.mjs (L1–752); parseArguments (L89–97); normalizeText (L98–106); slugify (L107–113); sha256 (L114–117); parseSeedDishes (L118–118); main (L119–123); parseDetailedSteps (L124–140)
- `scripts/content-audit.spec.mjs` — 6 indexed sections: seed audit export is non-destructive and dispositioned, external candidate snapshot preserves source and review gates, source research keeps coverage priorities and labels explicit, open source snapshots preserve counts, labels, and compressed artifact metadata, USDA intake preserves the complete MyPlate index and separate FDC enrichment scope, …. Sections: scripts/content-audit.spec.mjs (L1–136); seed audit export is non-destructive and dispositioned (L13–29); external candidate snapshot preserves source and review gates (L30–38); source research keeps coverage priorities and labels explicit (L39–49); open source snapshots preserve counts, labels, and compressed artifact metadata (L50–63); USDA intake preserves the complete MyPlate index and separate FDC enrichment scope (L64–82); consolidated audit covers every source and writes steps separately (L83–136)
- `scripts/content-export.real.spec.mjs` — 2 indexed sections: inventory, real read-only inventory retains duplicate and archived rows and detects same-ID edits. Sections: scripts/content-export.real.spec.mjs (L1–68); inventory (L13–26); real read-only inventory retains duplicate and archived rows and detects same-ID edits (L27–68)
- `scripts/content-integrity.spec.mjs` — 5 indexed sections: measured quantities cannot authorize a license or safety decision, exact content is independent of row IDs and sensitive to recipe details, source snapshots detect edits at constant counts and preserve private boundaries, blank wiki steps and incomplete instructions cannot count as full, live export refuses existing paths and symlink routes back to the repository. Sections: scripts/content-integrity.spec.mjs (L1–80); measured quantities cannot authorize a license or safety decision (L18–33); exact content is independent of row IDs and sensitive to recipe details (L34–41); source snapshots detect edits at constant counts and preserve private boundaries (L42–57); blank wiki steps and incomplete instructions cannot count as full (L58–66); live export refuses existing paths and symlink routes back to the repository (L67–80)

## Graph relations

- Depends on: [Seed and legacy content](RandoMeal--Data--Seed-Content), [Current Prisma data model](RandoMeal--Data--Current-Prisma), [Target product data model](RandoMeal--Data--Target-Model)
- Related: [Current dish catalog and ownership](RandoMeal--Backend--Catalog-Ownership)
- Supersedes: none
- Superseded by: none

## Retrieval tags

`content audit` · `recipes` · `ingredients` · `allergens` · `units` · `licenses` · `контент-аудит` · `лицензии`
