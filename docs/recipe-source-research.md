# Recipe source research

Research date: 2026-08-27

Status: **Wikibooks, Adam Bouhmad, ForkRecipe, the complete MyPlate.food index, and a FoodData Central Foundation Foods snapshot collected; full MyPlate records remain license-gated**

## Decision

No single source can safely cover every cuisine, meal form, dietary need, historical period, and
drinks category. The recommended intake is layered:

1. Wikibooks Cookbook for broad open-content discovery and the first structured candidate queue.
2. Adam Bouhmad's Open Recipe Archive for historical and global breadth, after record-level license
   and provenance checks.
3. ForkRecipe for a smaller but highly structured CC BY-SA collection with cuisine, category,
   flavor, and lineage fields.
4. MyPlate.food's complete index as a manifest for the preserved USDA MyPlate Kitchen library,
   followed by curated USDA/SNAP-Ed records only when bulk and record-level rights are approved.
5. Project Gutenberg for selective historical cookbooks, never as an automatic modern safety
   source.
6. USDA FoodData Central as a CC0 ingredient-nutrition enrichment source, not as recipe text.
7. TheMealDB and Recipe API only as paid or contractual runtime options; their terms do not allow
   us to assume a portable standalone database.

The machine-readable matrix is in `data/content-audit/source-research.json`. The generated source
registry in `data/content-audit/source-registry.json` contains the same intake gates used by the
audit tooling. Collected snapshots are written as `external-adam-*`, `external-forkrecipe-*`,
`external-myplate-*`, and `external-fooddata-central-*` artifacts in the same directory.

## Coverage map

| Need | Primary sources | Required handling |
| --- | --- | --- |
| Everyday mains and sides | Wikibooks, USDA MyPlate, SNAP-Ed | Preserve source URL, servings, units, allergens, and explicit diet claims |
| Breakfast, snacks, desserts, bread, pastry | Wikibooks, USDA MyPlate, ForkRecipe | Human review for baking units, eggs, milk, nuts, and ambiguous substitutions |
| Soups, salads, pasta, dumplings, sauces | Wikibooks, ForkRecipe, USDA MyPlate | Preserve source categories separately from product labels |
| Global cuisines and cultural tags | Wikibooks, Adam Bouhmad archive, TheMealDB | Keep culture/area/cuisine metadata; do not infer diet labels from cuisine |
| Historical recipes | Adam Bouhmad archive, Project Gutenberg | Check record-level rights, modernize units only as an auditable adaptation, review obsolete safety |
| Cocktails and drinks | Wikibooks, Cocktail Recipe Database, TheMealDB | Add alcohol and age-policy metadata; check recipe and image provenance |
| Vegetarian and vegan | Explicit Wikibooks/ForkRecipe/USDA labels | Map only explicit or human-verified claims to `vegetarian`/`vegan`; otherwise `usual` |
| Nutrition | USDA MyPlate recipe nutrition, FoodData Central | Keep estimates and source attribution; never imply clinical advice |

## License and provenance gates

The project must store provenance per recipe, not merely per source repository. At minimum the
record should retain source key, canonical URL or stable source ID, retrieval timestamp, source
revision or content hash, original author/source where available, license identifier and URL,
attribution text, and whether share-alike applies.

Repository-level licenses are not enough when a dataset contains copied third-party material.
This is especially important for the Adam Bouhmad archive, open JSON mirrors, USDA partner links,
Project Gutenberg's permissioned ebooks, and TheMealDB artwork. Images, video, logos, and other
media require independent rights checks.

## Existing label policy

The product currently has only `usual`, `vegetarian`, and `vegan`. Source categories such as
breakfast, dessert, cuisine, culture, beverage, and MyPlate food groups must remain separate
facets. A source's explicit vegan or vegetarian category may map to the matching existing label;
otherwise the candidate remains `usual` until a reviewer verifies another label. Ingredient-name
matching alone is not sufficient for a dietary claim.

Every candidate still receives `migrate`, `fix`, `verify_human`, or `exclude`. Additional sources
are intake candidates, not permission to publish automatically.

## Source decisions

### Use now

The Wikibooks collector produced 3,825 indexed pages and 2,040 structured candidates. The Adam
collector produced 54,843 structured historical candidates from 31 collections. The ForkRecipe
collector parsed 915 recipe modules; the repository advertises 916 because the remaining file is
the loader/index rather than a recipe module. These snapshots retain source URLs or repository
record URLs, source revisions or commit identifiers, source categories, existing label mapping,
content hashes, parsed ingredients and steps, attribution, and license metadata. All candidates
remain `verify_human`.

### Use next

The MyPlate.food index now provides all 1,072 recipe URLs as a manifest, but its API documents a
bulk-mirroring restriction and a 100-full-recipe daily free-tier cap. The current collector stores
the index only and requires an approved bulk license or official USDA export before copying full
records. SNAP-Ed should be curated from the portal with partner-level rights checks.

### Selective and supporting

Project Gutenberg is useful for historical breadth but includes both public-domain and permissioned
works, and historical instructions may be obsolete. FoodData Central is explicitly CC0 and should
be used to enrich canonical ingredient nutrition, with uncertainty preserved.

### Contract or hold

TheMealDB and Recipe API are not safe assumptions for a standalone imported corpus under their
current terms. Use them only after a paid/contractual decision. The HoChiPants archive, cocktail
database, and ARA corpus are specialized or QA candidates. The Epicurious mirror remains on hold
until its claimed license and record provenance are independently verified.

## Reproduction

```text
npm run content:audit
npm run content:collect:wikibooks
npm run content:collect:open -- --source=all --adam-dir=/path/to/open-recipe-archive --forkrecipe-dir=/path/to/forkrecipe-recipes
npm run content:collect:usda -- --myplate-index=/path/to/myplate-food-recipes.html --foundation-zip=/path/to/FoodData_Central_foundation_food_json_2026-04-30.zip
```

The collectors download no database rows and publish nothing to the product catalog. Their outputs
are intake snapshots with per-record review gates. The MyPlate index is a manifest until bulk rights
are approved; FoodData Central Foundation Foods is already available as a compact 363-record
nutrition-enrichment index.

## Sources reviewed

- [Wikibooks Cookbook](https://en.wikibooks.org/wiki/Cookbook:Recipes) and [Wikibooks copyrights](https://en.wikibooks.org/wiki/Wikibooks:Copyrights)
- [Adam Bouhmad Open Recipe Archive](https://github.com/AdamBouhmad/open-recipe-archive)
- [ForkRecipe Recipes](https://github.com/futurechef/forkrecipe-recipes)
- [USDA MyPlate Kitchen](https://www.myplate.gov/recipes) and [USDA MyPlate usage guidance](https://snaped.fns.usda.gov/sites/default/files/documents/WebinarSlides_Handout.pdf)
- [USDA SNAP-Ed](https://snaped.fns.usda.gov/) and [recipe inclusion criteria](https://www.fns.usda.gov/usda-foods/sharing-gallery-recipe-criteria)
- [USDA FoodData Central](https://fdc.nal.usda.gov/)
- [Project Gutenberg license policy](https://gutenberg.org/policy/license.html)
- [TheMealDB API](https://themealdb.com/api.php) and [terms](https://themealdb.com/terms_of_use.php)
- [Recipe API terms](https://recipe-api.com/terms)
- [HoChiPants Open Recipe Archive](https://github.com/HoChiPants/open-recipe-archive)
- [Cocktail Recipe Database](https://github.com/keikiqiu/cocktail-recipe-database)
- [ARA research corpus](https://github.com/interactive-cookbook/ara)
- [Epicurious dataset mirror](https://github.com/josephrmartinez/recipe-dataset)
