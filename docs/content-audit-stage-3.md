# Content audit and licensed recipe intake

Original audit 2026-08-27. Integrity and disposition update 2026-12-21.

Status: **repository snapshot and import candidates prepared; publication is not approved**

## Scope and safety boundary

This package inventories the current seed, provides a non-destructive live database exporter,
profiles content quality, records per-recipe disposition, builds additive reference dictionaries,
and collects open-licensed recipe candidate sets. It does not delete, merge, publish, or rewrite
any dish row.

Unknown source, license, allergen mapping, dietary fact, amount, unit, serving count, timing,
nutrition, or verification state remains explicitly unknown. A parser finding is not a safety
approval.

## Current catalog export

The reproducible repository snapshot contains 34 seed dishes from
`apps/api/prisma/seed.js`. The seed writes every dish as `source=manual`, `dishType=vegan`,
`status=approved`, and `createdBy=seed`; these values describe the current seed behavior, not
verified content facts.

`data/content-audit/existing-dishes.json` is the generated snapshot. Its
`destructive_operations` list is empty. A live export is intentionally separate:

```text
npm run content:export -- --out=/absolute/private-parent/new-inventory
```

Inject `DATABASE_URL` for an approved read-only account through the environment. Use an
existing private parent outside the checkout and supply a new absolute child directory.
A successful run writes `checksums.sha256.json` last. Discard incomplete output if the
command fails. Compare `audit-summary.json` field `source_sha256` between runs for changes
to the ordered review projection. The byte checksums include timestamps and can differ
between unchanged reads. Protect the entire directory as private recipe data.

Two exports of the disposable PostgreSQL 16 fixture agreed on all 34 content matches and
dispositions. An independent database test includes an archived duplicate, edits one step
while retaining its ID, verifies the changed snapshot and recomputes all ten file digests.
The production inventory and recovery backup remain outstanding.

## Existing seed findings

| Check | Result |
| --- | ---: |
| Recipes | 34 |
| Name, ingredients, and steps present | 34 / 34 / 34 |
| Existing `dishType=vegan` label | 34 |
| Ingredient amounts present | 0 / 139 |
| Ingredient units present | 0 / 139 |
| Recipes with a pattern-matched potential allergen, including add-ons | 33 |
| Recipes with ambiguous alternative or generic ingredient expressions | 26 |
| Recipes with missing source or license metadata | 34 |
| Recipes with missing servings, time, and nutrition metadata | 34 |
| Exact normalized duplicate groups | 0 |

The machine findings are stored in `data/content-audit/recipe-audit.json`,
`data/content-audit/data-quality-profile.json`, and
`data/content-audit/duplicate-analysis.json`. The current disposition is `verify_human` for all
34 seed recipes because provenance/license and safety facts are not recorded. The reasons for
repair remain attached as flags, notably missing quantity/unit and ambiguous alternatives.

The duplicate check is deliberately conservative: exact normalized names and exact normalized
content are reported automatically. Semantic near-duplicates are not auto-merged and require a
reviewer decision.

## Reference dictionaries

The generated dictionaries are additive, migration-ready reference data:

- `ingredient-dictionary.json` preserves raw aliases, canonical keys, candidate allergens, source
  recipe IDs, and `unverified` state. Optional add-ons are included because they can change safety.
- `allergen-dictionary.json` contains the 14 EU-style allergen keys used by the audit. Every
  mapping requires verification; unknown is not safe.
- `unit-dictionary.json` contains normalized mass, volume, count, and qualitative units,
  including `fl_oz`, `oz`, and `lb` discovered during source intake.
- `category-dictionary.json` contains meal/form categories. Source categories remain separate
  from product labels.
- The existing product labels remain the enum-compatible values `usual`, `vegetarian`, and
  `vegan`. No new label is silently written into `dishType`.

The consolidated pass covers the legacy seed and every collected external record:

- `all-recipe-audit.json`: 58,904 audit rows with source, labels, normalized categories,
  ingredient counts, step status, flags, and disposition;
- `all-recipe-steps.jsonl.gz`: one separate step record per recipe, with ordered step positions,
  text, and structured process fields where the source provides them;
- `all-recipe-steps-summary.json`: 57,831 complete lists, one missing instruction and 1,072
  explicit `not_collected` MyPlate index records. The file contains 325,751 non-blank steps.
- `ingredient-dictionary-all.json`, `allergen-dictionary-all.json`, `unit-dictionary-all.json`,
  and `category-dictionary-all.json`: consolidated source-aware dictionaries. The original
  un-suffixed dictionaries remain the legacy seed export for reproducibility.

## Licensed source intake

The source registry records the legacy seed as `license=unknown` and records external sources with
their individual intake gates. The Wikibooks collector fetched the category index and page
revisions through the official MediaWiki API and wrote:

- `external-wikibooks-recipe-index.json`: 3,825 recipe pages with page IDs, revision IDs, URLs,
  source categories, existing-label mapping, parse status, and content hash;
- `external-wikibooks-recipe-candidates.json`: 2,040 pages with parsed ingredient and procedure
  candidates;
- `external-source-summary.json`: collection totals, parse counts, label policy, and limitations.

Collection profile:

| Parse status | Pages |
| --- | ---: |
| Structured candidate | 2,040 |
| Missing procedure | 1,273 |
| Missing ingredients | 191 |
| Unstructured | 321 |

Existing-label mapping for the structured candidates:

| Existing label | Candidates |
| --- | ---: |
| `usual` | 1,695 |
| `vegetarian` | 222 |
| `vegan` | 140 |

The source default text license is recorded as `CC-BY-SA-4.0-or-compatible-page-license` with
the source license page and attribution/share-alike requirements attached to every candidate.
Images and other non-text media were not imported because their page-level licenses must be
checked separately. Every external candidate remains `verify_human`; source license, parser
quality, allergens, dietary labels, servings, timing, and nutrition must pass review before
publication.

Additional open-source snapshots are collected by `scripts/collect-open-recipe-sources.mjs`:

- `external-adam-recipe-index.json`: 54,843 records from 31 historical collections;
- `external-adam-recipe-candidates.jsonl.gz`: full candidate records in compressed JSON Lines;
- `external-adam-source-summary.json`: source commit, snapshot hash, quality flags, categories, and label counts;
- `external-forkrecipe-recipe-index.json`: 915 parsed recipe modules from the advertised 916-recipe repository;
- `external-forkrecipe-recipe-candidates.json`: structured ingredients, process nodes, lineage, labels, and review flags;
- `external-forkrecipe-source-summary.json`: source snapshot hash, quality flags, categories, cuisines, and label counts.
- `external-myplate-food-recipe-index.json`: the complete 1,072-record MyPlate.food index with source URLs, inferred categories, and review gates;
- `external-myplate-food-source-summary.json`: archive snapshot hash, license boundary, and index-only collection reason;
- `external-fooddata-central-ingredient-index.json`: 363 usable Foundation Foods ingredient records from the 2026-04-30 snapshot with selected nutrient fields and FDC identifiers;
- `external-fooddata-central-source-summary.json`: CC0 source metadata, dataset hash, and enrichment limitations.

Adam Bouhmad records are historical and remain `verify_human` because units, obsolete practices,
jurisdictional public-domain status, allergens, and source provenance require review. ForkRecipe
records retain CC BY-SA 4.0 attribution/share-alike metadata; baker percentages and parts are not
serving quantities and cannot be imported as such without conversion.

The MyPlate.food archive exposed a complete 1,072-record index, which was collected as a manifest.
Its documented API explicitly excludes systematic bulk mirroring from the free tier, so full recipe
records were not copied; an approved bulk license or official USDA export is required. SNAP-Ed
remains a curated partner intake because the portal was not available for a rights-safe bulk crawl.
FoodData Central Foundation Foods was collected separately as 363 usable CC0 ingredient/nutrition records,
not as recipe text.

Of 58,904 records, 58,903 require human review. Bicol Express (`wikibooks-464385`) has a
blank instruction after markup removal. Its audit row remains present as `exclude` with
`missing_steps` and an empty step list. No raw source was changed. A reviewer must verify
a usable instruction, rights, safety and units before reconsideration. The consolidated
digest covers ordered source records and dictionary inputs, excluding run timestamps.
The gzip reader decodes UTF-8 across chunk boundaries. Three damaged titles from the
Adam archive now match the raw input. No other audit rows changed beyond those titles
and the Bicol Express disposition.

The collector can be rerun with:

```text
npm run content:collect:wikibooks
```

## Disposition contract

Each recipe receives exactly one disposition:

- `migrate`: all required structural, provenance, safety, and publication checks pass;
- `fix`: the recipe is usable after deterministic normalization or content repair;
- `verify_human`: a reviewer must resolve safety, licensing, provenance, ambiguous content, or
  non-deterministic interpretation;
- `exclude`: required content is absent or a reviewer rejects the recipe for publication.

No recipe is automatically published by this package. The next safe step is a reviewer queue for
the 34 seed recipes and the structured external candidates, followed by an additive import into
the normalized target model only for approved records.

## Reproduction and artifacts

```text
npm run content:audit
npm run content:collect:wikibooks
npm run content:collect:open -- --source=all --adam-dir=/path/to/open-recipe-archive --forkrecipe-dir=/path/to/forkrecipe-recipes
npm run content:collect:usda -- --myplate-index=/path/to/myplate-food-recipes.html --foundation-zip=/path/to/FoodData_Central_foundation_food_json_2026-04-30.zip
npm run content:consolidate
```

The generator is `scripts/content-audit.mjs`; the read-only external collectors are
`scripts/collect-wikibooks-recipes.mjs` and `scripts/collect-open-recipe-sources.mjs`. Both preserve
source hashes and are safe to rerun over the audit directory.

## Stage 3.2 acceptance contract (2026-12-21)

Run live inventory in one read-only, consistent PostgreSQL transaction. Require an explicit
new private output directory outside the repository. Refuse existing destinations and
repository paths, including symlink aliases. Never overwrite seed artifacts or log a DB URL.
The inventory includes archived dishes, their ingredients, ordered steps, add-on groups and
options, and image identities with a source fingerprint. Exclude owner identity, history,
session data, raw image URLs and recognition payloads. This projection is for review. A
separate database backup remains necessary for recovery.

For both seed and live rows, exclude structurally missing content and require manual review
of unknown provenance, licensing or safety. Blank step text cannot pass as a full instruction.
Keep raw source snapshots intact. Flag incomplete harvested candidates, preserve their IDs for
review and keep intentionally uncollected index entries distinct. Keep valid procedural order.
Compare normalized recipe content independently of IDs, including quantities, optionality,
ordered instructions and add-ons. Do not merge duplicates. A snapshot digest must be stable
across repeated reads and sensitive to content changes with identical IDs and counts. Produce
a separate byte checksum manifest for the live output. Audit findings never publish data.
