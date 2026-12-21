import { pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(import.meta.dirname, '..');
const seedPath = path.join(root, 'apps/api/prisma/seed.js');
const defaultOutputDir = path.join(root, 'data/content-audit');

const allergenDefinitions = [
  ['celery', 'Celery'],
  ['cereals_with_gluten', 'Cereals containing gluten'],
  ['crustaceans', 'Crustaceans'],
  ['eggs', 'Eggs'],
  ['fish', 'Fish'],
  ['lupin', 'Lupin'],
  ['milk', 'Milk'],
  ['molluscs', 'Molluscs'],
  ['mustard', 'Mustard'],
  ['peanuts', 'Peanuts'],
  ['sesame', 'Sesame'],
  ['soya', 'Soya'],
  ['sulphites', 'Sulphites'],
  ['tree_nuts', 'Tree nuts'],
];

const unitDefinitions = [
  ['g', 'gram', 'mass'],
  ['kg', 'kilogram', 'mass'],
  ['ml', 'millilitre', 'volume'],
  ['l', 'litre', 'volume'],
  ['fl_oz', 'fluid ounce', 'volume'],
  ['oz', 'ounce', 'mass'],
  ['lb', 'pound', 'mass'],
  ['tsp', 'teaspoon', 'volume'],
  ['tbsp', 'tablespoon', 'volume'],
  ['cup', 'cup', 'volume'],
  ['piece', 'piece', 'count'],
  ['serving', 'serving', 'count'],
  ['pinch', 'pinch', 'count'],
  ['to_taste', 'to taste', 'qualitative'],
];

const categoryDefinitions = [
  ['breakfast', 'Breakfast', 'meal'],
  ['lunch', 'Lunch', 'meal'],
  ['dinner', 'Dinner', 'meal'],
  ['snack', 'Snack', 'meal'],
  ['dessert', 'Dessert', 'meal'],
  ['beverage', 'Beverage', 'form'],
  ['soup', 'Soup', 'form'],
  ['salad', 'Salad', 'form'],
  ['side', 'Side dish', 'form'],
  ['main', 'Main dish', 'form'],
  ['bowl', 'Bowl', 'form'],
  ['wrap', 'Wrap or sandwich', 'form'],
  ['pasta', 'Pasta or noodles', 'form'],
  ['casserole', 'Casserole or pie', 'form'],
  ['dumpling', 'Dumpling', 'form'],
  ['sauce', 'Sauce or spread', 'form'],
  ['bread', 'Bread or pastry', 'form'],
];

const ingredientPatterns = [
  ['cereals_with_gluten', /\b(bread|flour|pasta|noodles?|lasagna|lavash|tortilla|bun|breadcrumbs|pastry|pita|dumpling wrappers?)\b/i],
  ['peanuts', /\b(peanuts?|peanut butter)\b/i],
  ['sesame', /\b(sesame|tahini)\b/i],
  ['soya', /\b(tofu|soy|soya|edamame|teriyaki)\b/i],
  ['mustard', /\bmustard\b/i],
  ['milk', /\b(milk|yogurt|mayo|mayonnaise|bechamel|cheese|sour cream|butter)\b/i],
  ['eggs', /\beggs?\b/i],
  ['tree_nuts', /\b(almonds?|walnuts?|cashews?|hazelnuts?|pistachios?)\b/i],
  ['fish', /\b(fish|anchovy|tuna|salmon)\b/i],
  ['crustaceans', /\b(shrimp|prawn|crab|lobster)\b/i],
  ['molluscs', /\b(mussel|oyster|squid|octopus)\b/i],
  ['celery', /\bcelery\b/i],
  ['lupin', /\blupin\b/i],
  ['sulphites', /\b(sulphite|sulfite)\b/i],
];

const ambiguousIngredientPatterns = [
  /\//,
  /\bor\b/i,
  /\b(sauce|mayo|mayonnaise|yogurt|cheese|bechamel|sour cream|pesto|broth|stock)\b/i,
  /\b(vegetables|herbs|spices|salad|flour|patty|filling)\b/i,
];

function parseArguments(argv) {
  const values = new Map();
  for (const argument of argv.slice(2)) {
    const [key, value] = argument.split('=', 2);
    if (key.startsWith('--')) values.set(key.slice(2), value ?? true);
  }
  return values;
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function slugify(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function parseSeedDishes(source) {
  const match = source.match(/const dishes = \[([\s\S]*?)\n\];\n\nasync function main/);
  if (!match) throw new Error('Could not locate seed dishes');
  return Function(`return [${match[1]}];`)();
}

function parseDetailedSteps(source) {
  const match = source.match(/const DETAILED_STEPS_SOURCE = `([\s\S]*?)`;/);
  if (!match) throw new Error('Could not locate detailed seed steps');
  const steps = new Map();
  let current = null;
  for (const line of match[1].split('\n').map((item) => item.trim()).filter(Boolean)) {
    const header = line.match(/^\d+\.\s+(.+)$/);
    if (header) {
      current = normalizeText(header[1]);
      steps.set(current, []);
    } else if (current) {
      steps.get(current).push(line);
    }
  }
  return steps;
}

function inferCategories(name) {
  const value = normalizeText(name);
  const categories = [];
  const rules = [
    ['soup', /\b(soup|solyanka|chili)\b/],
    ['pasta', /\b(pasta|noodle|ramen|udon|lasagna)\b/],
    ['bowl', /\bbowl\b/],
    ['wrap', /\b(shawarma|sandwich|taco|burrito|burger|pita|lavash|quesadilla|toast)\b/],
    ['dumpling', /\b(dumpling|gyoza|samsa)\b/],
    ['casserole', /\b(casserole|pie)\b/],
    ['side', /\b(potatoes|lentils|rice)\b/],
    ['main', /.*/],
  ];
  for (const [key, rule] of rules) {
    if (rule.test(value)) {
      categories.push(key);
      break;
    }
  }
  return categories;
}

function findAllergens(value) {
  return ingredientPatterns
    .filter(([, pattern]) => pattern.test(value))
    .map(([key]) => key);
}

function isAmbiguousIngredient(value) {
  return ambiguousIngredientPatterns.some((pattern) => pattern.test(value));
}

function auditIngredient(rawName) {
  const name = String(rawName ?? '').trim();
  const allergens = findAllergens(name);
  const ambiguity = isAmbiguousIngredient(name);
  const issues = [];
  if (allergens.length) issues.push('potential_allergen');
  if (ambiguity) issues.push('ambiguous_ingredient_expression');
  return {
    raw_name: name,
    normalized_name: normalizeText(name),
    canonical_key: slugify(name),
    allergen_keys: allergens,
    issues,
  };
}

function inspectDish(name, ingredients, steps, addOns) {
  const instructions = steps.map(step => normalizeText(typeof step === 'string' ? step : step.text));
  const flags = [];
  const ingredientNames = [...ingredients.map((item) => item.name), ...addOns.map((item) => item.value)].join(' | ');
  if (!name?.trim()) flags.push({ code: 'missing_name', severity: 'critical' });
  if (!ingredients.length || ingredients.some(item => !item.name?.trim())) flags.push({ code: 'missing_ingredients', severity: 'critical' });
  if (!instructions.length || instructions.some(text => !text)) flags.push({ code: 'missing_steps', severity: 'critical' });
  if (ingredients.some((item) => !item.amount?.trim() || !item.unit?.trim())) {
    flags.push({ code: 'ingredient_amount_or_unit_missing', severity: 'high' });
  }
  if (ingredients.some((item) => item.issues.includes('ambiguous_ingredient_expression'))) {
    flags.push({ code: 'ambiguous_ingredient_expression', severity: 'high' });
  }
  const allergenKeys = [...new Set([...ingredients.flatMap((item) => item.allergen_keys), ...addOns.flatMap((item) => item.allergen_keys)])];
  if (allergenKeys.length) flags.push({ code: 'potential_allergens_unverified', severity: 'high', details: allergenKeys });
  if (/(mayo|mayonnaise|bechamel|cheese sauce|yogurt\/mayo|vegan sour cream)/i.test(ingredientNames)) {
    flags.push({ code: 'dietary_claim_needs_ingredient_verification', severity: 'high' });
  }
  flags.push({ code: 'source_or_license_not_recorded', severity: 'high' });
  flags.push({ code: 'servings_time_nutrition_not_recorded', severity: 'medium' });
  const content = {
    name: normalizeText(name),
    ingredients: ingredients.map(item => JSON.stringify([
      normalizeText(item.name), normalizeText(item.amount), normalizeText(item.unit), item.optional,
    ])).sort(),
    steps: instructions,
    options: addOns.map(item => JSON.stringify([
      normalizeText(item.group_key ?? 'can_add'), normalizeText(item.value),
    ])).sort(),
  };
  return {
    content_hash: sha256(JSON.stringify(content)),
    audit: {
      flags,
      potential_allergen_keys: allergenKeys,
      disposition: flags.some(item => item.severity === 'critical') ? 'exclude' : 'verify_human',
      confidence: 'high_for_structural_findings_low_for_safety',
    },
  };
}

export function normalizeDish(raw, index, stepsByDish) {
  const name = String(raw.name ?? '').trim();
  const ingredients = (raw.ingredients ?? []).map((nameValue, ingredientIndex) => {
    const audit = auditIngredient(nameValue);
    return {
      position: ingredientIndex + 1,
      name: audit.raw_name,
      amount: null,
      unit: null,
      optional: false,
      canonical_key: audit.canonical_key,
      allergen_keys: audit.allergen_keys,
      issues: audit.issues,
    };
  });
  const addOns = (raw.addOns ?? []).map((value, optionIndex) => {
    const audit = auditIngredient(value);
    return {
      position: optionIndex + 1,
      value,
      canonical_key: audit.canonical_key,
      allergen_keys: audit.allergen_keys,
      issues: audit.issues,
    };
  });
  const steps = stepsByDish?.get(normalizeText(name)) ?? String(raw.preparation ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((text, stepIndex) => ({ position: stepIndex + 1, text }));
  return {
    id: `seed-${String(index + 1).padStart(4, '0')}`,
    name,
    description: raw.preparation ?? null,
    source: raw.source ?? 'manual',
    source_type: 'legacy_seed',
    source_url: null,
    license: 'unknown',
    existing_labels: ['vegan'],
    dish_type: 'vegan',
    status: 'approved',
    categories: inferCategories(name),
    ingredients,
    steps,
    add_ons: addOns,
    ...inspectDish(name, ingredients, steps, addOns),
  };
}

function orderedById(rows = []) {
  return [...rows].sort((a, b) => a.id === b.id ? 0 : a.id < b.id ? -1 : 1);
}

export function normalizeLiveDish(raw, index) {
  const groups = orderedById(raw.addGroups);
  const source = raw.source ?? 'manual';
  const ingredients = orderedById(raw.ingredients).map((item, ingredientIndex) => {
    const audit = auditIngredient(item.name);
    return {
      id: item.id,
      position: ingredientIndex + 1,
      name: item.name,
      amount: item.amount ?? null,
      unit: item.unit ?? null,
      optional: Boolean(item.optional),
      canonical_key: audit.canonical_key,
      allergen_keys: audit.allergen_keys,
      issues: audit.issues,
    };
  });
  const steps = (raw.steps ?? []).map(({ id, position, text }) => ({ id, position, text })).sort((a, b) => a.position - b.position);
  const addOns = groups.flatMap((group) => orderedById(group.options).map((option, optionIndex) => {
    const audit = auditIngredient(option.value);
    return {
      id: option.id,
      group_id: group.id,
      group_key: group.groupKey,
      position: optionIndex + 1,
      value: option.value,
      canonical_key: audit.canonical_key,
      allergen_keys: audit.allergen_keys,
      issues: audit.issues,
    };
  }));
  return {
    id: raw.id ?? `live-${String(index + 1).padStart(4, '0')}`,
    name: raw.name,
    description: raw.description ?? null,
    source,
    source_type: 'live_database',
    source_url: null,
    license: 'unknown',
    existing_labels: [raw.dishType ?? 'usual'],
    dish_type: raw.dishType ?? 'usual',
    status: raw.status ?? 'approved',
    archived_at: raw.archivedAt ?? null,
    categories: inferCategories(raw.name),
    ingredients,
    steps,
    add_ons: addOns,
    add_groups: groups.map(({ id, groupKey, label }) => ({ id, group_key: groupKey, label })),
    images: orderedById(raw.images).map(({ id, createdAt, imageUrl }) => ({
      id, created_at: createdAt, url_sha256: sha256(imageUrl),
    })),
    ...inspectDish(raw.name, ingredients, steps, addOns),
  };
}

export function liveSnapshot(rows) {
  const dishes = orderedById(rows).map(normalizeLiveDish);
  return { dishes, sourceHash: sha256(JSON.stringify(dishes)) };
}

function buildIngredientDictionary(dishes) {
  const entries = new Map();
  for (const dish of dishes) {
    const ingredients = [
      ...dish.ingredients.map((ingredient) => ({ name: ingredient.name, canonical_key: ingredient.canonical_key, allergen_keys: ingredient.allergen_keys })),
      ...dish.add_ons.map((ingredient) => ({ name: ingredient.value, canonical_key: ingredient.canonical_key, allergen_keys: ingredient.allergen_keys })),
    ];
    for (const ingredient of ingredients) {
      const current = entries.get(ingredient.canonical_key) ?? {
        key: ingredient.canonical_key,
        canonical_name: ingredient.name,
        aliases: [],
        category: 'unclassified',
        allergen_keys: [],
        dietary_status: 'unknown',
        verification_status: 'unverified',
        source_recipe_ids: [],
      };
      if (!current.aliases.includes(ingredient.name)) current.aliases.push(ingredient.name);
      current.allergen_keys = [...new Set([...current.allergen_keys, ...ingredient.allergen_keys])].sort();
      if (!current.source_recipe_ids.includes(dish.id)) current.source_recipe_ids.push(dish.id);
      entries.set(ingredient.canonical_key, current);
    }
  }
  return [...entries.values()].sort((a, b) => a.key.localeCompare(b.key));
}

function buildSourceRegistry() {
  return [
    {
      key: 'legacy-seed',
      name: 'RandoMeal legacy seed',
      source_type: 'repository_seed',
      canonical_url: null,
      license: 'unknown',
      attribution_required: 'unknown',
      import_policy: 'quarantine_until_owner_or_license_provenance_is_recorded',
      notes: 'The repository seed contains recipe-like content but no source URL, author, license, or verification record.',
    },
    {
      key: 'wikibooks-cookbook',
      name: 'Wikibooks Cookbook',
      source_type: 'open_licensed_reference',
      canonical_url: 'https://en.wikibooks.org/wiki/Cookbook:Recipes',
      license: 'CC-BY-SA-4.0-or-compatible-page-license',
      license_url: 'https://en.wikibooks.org/wiki/Wikibooks:Copyrights',
      attribution_required: true,
      share_alike_required: true,
      media_license_requires_page_check: true,
      import_policy: 'metadata_and_text_allowed_only_with_page_level_license_check_and_attribution',
      notes: 'Recipe text may be reused under the page license; images and other non-text media require separate license verification.',
    },
    {
      key: 'open-recipe-archive-adambouhmad',
      name: 'Open Recipe Archive by Adam Bouhmad',
      source_type: 'open_recipe_archive',
      canonical_url: 'https://github.com/AdamBouhmad/open-recipe-archive',
      license: 'record-level-public-domain-or-permissive-license',
      license_url: 'https://github.com/AdamBouhmad/open-recipe-archive#provenance-and-licensing',
      attribution_required: 'record_level',
      share_alike_required: 'record_level',
      provenance_required: true,
      import_policy: 'candidate_intake_only_after_record_license_source_url_and_content_quality_checks',
      notes: 'The repository advertises 54,843 historical recipes across 31 collections and 30+ countries. The repository license is separate from each recipe record; preserve and validate every record license and source URL.',
    },
    {
      key: 'forkrecipe-recipes',
      name: 'ForkRecipe Recipes',
      source_type: 'structured_open_recipe_collection',
      canonical_url: 'https://github.com/futurechef/forkrecipe-recipes',
      license: 'CC-BY-SA-4.0',
      license_url: 'https://github.com/futurechef/forkrecipe-recipes/blob/main/LICENSE',
      attribution_required: true,
      share_alike_required: true,
      provenance_required: true,
      import_policy: 'candidate_intake_after_snapshot_hash_and_record_provenance_check',
      notes: 'Structured recipe modules with cuisine, category, flavor, and lineage metadata. The collection is useful for normalization and coverage but requires attribution and share-alike handling.',
    },
    {
      key: 'myplate-food-archive',
      name: 'MyPlate.food preserved USDA MyPlate Kitchen archive',
      source_type: 'independent_archive_of_government_recipe_library',
      canonical_url: 'https://myplate.food/recipes',
      license: 'underlying-usda-public-domain-claim-plus-archive-layer-license',
      license_url: 'https://myplate.food/partners#recipe-licensing',
      attribution_required: true,
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'index_only_until_bulk_license_and_record_level_rights_are_verified',
      notes: 'The archive indexes 1,072 preserved MyPlate Kitchen records and states that underlying USDA recipes are public domain. Its enhanced layer and bulk delivery have separate licensing terms; the current intake stores the complete index but not full records.',
    },
    {
      key: 'usda-myplate-kitchen',
      name: 'USDA MyPlate Kitchen',
      source_type: 'government_recipe_collection',
      canonical_url: 'https://www.myplate.gov/recipes',
      license: 'public-domain-for-usda-owned-content-with-partner-source-exceptions',
      license_url: 'https://snaped.fns.usda.gov/sites/default/files/documents/WebinarSlides_Handout.pdf',
      attribution_required: 'recommended',
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'candidate_intake_for_usda_owned_records_with_record_level_source_and_rights_check',
      notes: 'Official recipes provide servings, directions, food-group mapping, and often nutrition. A recipe page can cite an external adapting source, so public-domain treatment must be checked per record; USDA marks, logos, images, and partner material need separate review.',
    },
    {
      key: 'usda-snap-ed',
      name: 'USDA SNAP-Ed recipe network',
      source_type: 'government_recipe_portal',
      canonical_url: 'https://snaped.fns.usda.gov/',
      license: 'record-level-usda-or-partner-specific',
      license_url: 'https://www.nal.usda.gov/web-policies-and-important-links',
      attribution_required: 'record_level',
      share_alike_required: 'record_level',
      provenance_required: true,
      import_policy: 'links_or_candidates_only_until_each_partner_record_license_is_verified',
      notes: 'Useful for affordable, practical, family, and seasonal recipes, but the portal links partner content with different rights and review depth.',
    },
    {
      key: 'usda-fooddata-central',
      name: 'USDA FoodData Central',
      source_type: 'nutrition_reference',
      canonical_url: 'https://fdc.nal.usda.gov/',
      license: 'CC0-1.0',
      license_url: 'https://fdc.nal.usda.gov/',
      attribution_required: 'recommended',
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'nutrition_enrichment_only_not_recipe_text_source',
      notes: 'Public-domain nutrient data is a supporting source for ingredient normalization and nutrition estimation, not a recipe corpus.',
    },
    {
      key: 'project-gutenberg-cookbooks',
      name: 'Project Gutenberg cookbooks',
      source_type: 'historical_cookbook_archive',
      canonical_url: 'https://www.gutenberg.org/',
      license: 'record-level-public-domain-or-permissioned',
      license_url: 'https://gutenberg.org/policy/license.html',
      attribution_required: 'record_level',
      share_alike_required: 'record_level',
      provenance_required: true,
      import_policy: 'selective_historical_intake_after_ebook_rights_and_safety_review',
      notes: 'Good for historical and regional breadth. Public-domain status is jurisdiction- and ebook-specific; permissioned works are not automatically reusable, and historical instructions may be unsafe or obsolete.',
    },
    {
      key: 'themealdb',
      name: 'TheMealDB',
      source_type: 'licensed_recipe_api',
      canonical_url: 'https://themealdb.com/api.php',
      license: 'terms-restricted-paid-public-app-use',
      license_url: 'https://themealdb.com/terms_of_use.php',
      attribution_required: 'contract_and_artwork_specific',
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'runtime_or_paid_contract_candidate_do_not_bulk_cache_free_tier',
      notes: 'Useful global category and area coverage through an API. The terms distinguish development access from public app use and require separate treatment of third-party content and artwork.',
    },
    {
      key: 'recipe-api-com',
      name: 'Recipe API',
      source_type: 'commercial_recipe_api',
      canonical_url: 'https://recipe-api.com/terms',
      license: 'terms-restricted-no-standalone-bulk-dataset',
      license_url: 'https://recipe-api.com/terms',
      attribution_required: false,
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'runtime_api_or_written_data_license_only_not_bulk_import_or_model_training',
      notes: 'Structured recipes and nutrition may help runtime enrichment, but the terms prohibit bulk extraction into a competing standalone database without written agreement.',
    },
    {
      key: 'open-recipe-archive-hochipants',
      name: 'Open Recipe Archive by HoChiPants',
      source_type: 'open_recipe_archive',
      canonical_url: 'https://github.com/HoChiPants/open-recipe-archive',
      license: 'CC0-1.0-for-original-repository-data',
      license_url: 'https://github.com/HoChiPants/open-recipe-archive',
      attribution_required: 'record_level',
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'low_priority_candidate_intake_after_record_provenance_and_originality_check',
      notes: 'Portable JSON catalog with an open-data claim. Treat original repository data and linked third-party recipe text or images separately until each record is checked.',
    },
    {
      key: 'cocktail-recipe-database',
      name: 'Cocktail Recipe Database',
      source_type: 'specialized_drinks_collection',
      canonical_url: 'https://github.com/keikiqiu/cocktail-recipe-database',
      license: 'MIT-repository-license-record-level-content-check-required',
      license_url: 'https://github.com/keikiqiu/cocktail-recipe-database',
      attribution_required: 'record_level',
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'low_priority_drinks_supplement_after_content_and_rights_check',
      notes: 'Small drinks-only supplement. The repository license does not by itself establish rights to every recipe or image.',
    },
    {
      key: 'ara-research-corpus',
      name: 'ARA recipe research corpus',
      source_type: 'research_recipe_corpus',
      canonical_url: 'https://github.com/interactive-cookbook/ara',
      license: 'CC-BY-4.0-data-apache-2.0-code',
      license_url: 'https://github.com/interactive-cookbook/ara',
      attribution_required: true,
      share_alike_required: false,
      provenance_required: true,
      import_policy: 'qa_and_evaluation_only_not_broad_production_corpus',
      notes: 'Small research corpus with explicit data licensing; useful for parser and cooking-action tests rather than catalog breadth.',
    },
    {
      key: 'recipe-dataset-epicurious',
      name: 'Epicurious recipe dataset mirror',
      source_type: 'secondary_dataset_mirror',
      canonical_url: 'https://github.com/josephrmartinez/recipe-dataset',
      license: 'claimed-CC-BY-SA-3.0-unverified',
      license_url: 'https://github.com/josephrmartinez/recipe-dataset',
      attribution_required: 'unknown',
      share_alike_required: 'unknown',
      provenance_required: true,
      import_policy: 'hold_until_original_source_rights_and_record_provenance_are_verified',
      notes: 'The repository advertises a 5,000-recipe Epicurious set, but a secondary claim is not sufficient evidence that the source publication or records are reusable.',
    },
  ];
}

export function buildDuplicateReport(dishes) {
  const groups = [];
  const addGroups = (type, keyFn) => {
    const buckets = new Map();
    for (const dish of dishes) {
      const key = keyFn(dish);
      const bucket = buckets.get(key) ?? [];
      bucket.push(dish.id);
      buckets.set(key, bucket);
    }
    for (const [key, ids] of buckets) {
      if (ids.length > 1) groups.push({ type, key, recipe_ids: ids });
    }
  };
  addGroups('exact_name', (dish) => normalizeText(dish.name));
  addGroups('exact_content', (dish) => dish.content_hash);
  return {
    methods: [
      'exact_name uses normalized case, apostrophes, and whitespace.',
      'exact_content uses the normalized title, ingredients with quantities and optionality, ordered steps and grouped options.',
      'Near-duplicate semantic titles are not auto-merged and require reviewer confirmation.',
    ],
    duplicate_group_count: groups.length,
    groups,
  };
}

function buildDataQualityProfile(dishes) {
  const recipeCount = dishes.length;
  const ingredientCount = dishes.reduce((sum, dish) => sum + dish.ingredients.length, 0);
  const addOnCount = dishes.reduce((sum, dish) => sum + dish.add_ons.length, 0);
  const stepCount = dishes.reduce((sum, dish) => sum + dish.steps.length, 0);
  const count = (predicate, total) => ({ count: dishes.filter(predicate).length, rate: total ? dishes.filter(predicate).length / total : 0 });
  const ingredientCountBy = (predicate) => {
    const matching = dishes.reduce((sum, dish) => sum + dish.ingredients.filter(predicate).length, 0);
    return { count: matching, rate: ingredientCount ? matching / ingredientCount : 0 };
  };
  return {
    grain: 'one row per recipe in recipe_audit and one row per ingredient in ingredient_dictionary',
    recipe_count: recipeCount,
    ingredient_count: ingredientCount,
    add_on_count: addOnCount,
    step_count: stepCount,
    recipe_fields: {
      name_present: count((dish) => Boolean(dish.name), recipeCount),
      ingredients_present: count((dish) => dish.ingredients.length > 0, recipeCount),
      steps_present: count((dish) => dish.steps.length > 0, recipeCount),
      source_url_present: count((dish) => Boolean(dish.source_url), recipeCount),
      license_known: count((dish) => dish.license !== 'unknown', recipeCount),
      categories_present: count((dish) => dish.categories.length > 0, recipeCount),
    },
    ingredient_fields: {
      amount_present: ingredientCountBy((ingredient) => ingredient.amount !== null),
      unit_present: ingredientCountBy((ingredient) => ingredient.unit !== null),
      allergen_candidate_present: ingredientCountBy((ingredient) => ingredient.allergen_keys.length > 0),
    },
    quality_dimensions: ['completeness', 'uniqueness', 'validity', 'consistency', 'integrity', 'timeliness'],
    limitations: ['Validity is parser-based for seed text; safety, license, and semantic duplicate findings require human review.'],
  };
}

function buildDictionaries() {
  return {
    allergens: allergenDefinitions.map(([key, label]) => ({ key, label, verification_required: true, unknown_is_not_safe: true })),
    units: unitDefinitions.map(([key, label, dimension]) => ({ key, label, dimension, allowed_for_import: true })),
    categories: categoryDefinitions.map(([key, label, kind]) => ({ key, label, kind, source: 'target-taxonomy-proposal' })),
  };
}

function summarize(dishes, mode, sourceHash) {
  const distribution = Object.fromEntries(['migrate', 'fix', 'verify_human', 'exclude'].map((key) => [key, dishes.filter((dish) => dish.audit.disposition === key).length]));
  const allergenCounts = Object.fromEntries(allergenDefinitions.map(([key]) => [key, dishes.filter((dish) => dish.audit.potential_allergen_keys.includes(key)).length]));
  const flagCounts = {};
  for (const dish of dishes) {
    for (const flag of dish.audit.flags) flagCounts[flag.code] = (flagCounts[flag.code] ?? 0) + 1;
  }
  const duplicateReport = buildDuplicateReport(dishes);
  return {
    generated_at: new Date().toISOString(),
    export_mode: mode,
    source_file: mode === 'seed' ? 'apps/api/prisma/seed.js' : null,
    source_sha256: sourceHash,
    recipe_count: dishes.length,
    disposition_counts: distribution,
    existing_label_counts: Object.fromEntries([...new Set(dishes.flatMap((dish) => dish.existing_labels))].sort().map((label) => [label, dishes.filter((dish) => dish.existing_labels.includes(label)).length])),
    potential_allergen_recipe_counts: allergenCounts,
    flag_counts: flagCounts,
    duplicate_group_count: duplicateReport.duplicate_group_count,
    limitations: [
      'Seed export is a repository snapshot when export_mode is seed; it is not evidence of live database row counts.',
      'Allergen matches are pattern-based candidates and require human verification against the actual ingredient label and formulation.',
      'Unknown source, license, amount, unit, nutrition, time, and servings are preserved as unknown rather than inferred.',
    ],
  };
}

async function loadDishes(mode) {
  if (mode === 'seed') {
    const source = await fs.readFile(seedPath, 'utf8');
    const raw = parseSeedDishes(source);
    const steps = parseDetailedSteps(source);
    return { dishes: raw.map((item, index) => normalizeDish(item, index, steps)), sourceHash: sha256(source) };
  }
  if (mode !== 'live') throw new Error(`Unsupported source mode: ${mode}`);
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for --source=live');
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.$transaction(async tx => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const orderBy = { id: 'asc' };
      return tx.dish.findMany({
        orderBy,
        select: {
          id: true, name: true, description: true, source: true, dishType: true, status: true, archivedAt: true,
          ingredients: { orderBy, select: { id: true, name: true, amount: true, unit: true, optional: true } },
          steps: { orderBy: { position: 'asc' }, select: { id: true, position: true, text: true } },
          addGroups: { orderBy, select: {
            id: true, groupKey: true, label: true,
            options: { orderBy, select: { id: true, value: true } },
          } },
          images: { orderBy, select: { id: true, imageUrl: true, createdAt: true } },
        },
      });
    }, { isolationLevel: 'RepeatableRead', timeout: 60000 });
    return liveSnapshot(rows);
  } catch {
    throw new Error('Read-only inventory failed. Check the PostgreSQL connection and permissions.');
  } finally {
    await prisma.$disconnect();
  }
}

async function writeJson(outputDir, fileName, value) {
  await fs.writeFile(path.join(outputDir, fileName), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function privateDirectory(destination) {
  if (typeof destination !== 'string' || !destination.trim() || !path.isAbsolute(destination)) {
    throw new Error('Live export requires --out=/absolute/new-directory outside this checkout.');
  }
  const target = path.resolve(destination);
  const parent = await fs.realpath(path.dirname(target));
  const repository = await fs.realpath(root);
  const relative = path.relative(repository, parent);
  if (relative !== '..' && !relative.startsWith('..' + path.sep)) {
    throw new Error('Choose a new directory outside this checkout.');
  }
  const directory = path.join(parent, path.basename(target));
  await fs.mkdir(directory, { mode: 0o700 });
  return directory;
}

async function main() {
  const args = parseArguments(process.argv);
  const mode = args.get('source') ?? 'seed';
  const outputDir = mode === 'live'
    ? await privateDirectory(args.get('out'))
    : path.resolve(String(args.get('out') ?? defaultOutputDir));
  const { dishes, sourceHash } = await loadDishes(mode);
  if (mode === 'seed') await fs.mkdir(outputDir, { recursive: true });
  await writeJson(outputDir, 'existing-dishes.json', { generated_at: new Date().toISOString(), export_mode: mode, destructive_operations: [], dishes });
  await writeJson(outputDir, 'recipe-audit.json', dishes.map((dish) => ({ id: dish.id, name: dish.name, existing_labels: dish.existing_labels, categories: dish.categories, ingredient_count: dish.ingredients.length, step_count: dish.steps.length, flags: dish.audit.flags, potential_allergen_keys: dish.audit.potential_allergen_keys, disposition: dish.audit.disposition, confidence: dish.audit.confidence })));
  await writeJson(outputDir, 'ingredient-dictionary.json', buildIngredientDictionary(dishes));
  await writeJson(outputDir, 'allergen-dictionary.json', buildDictionaries().allergens);
  await writeJson(outputDir, 'unit-dictionary.json', buildDictionaries().units);
  await writeJson(outputDir, 'category-dictionary.json', buildDictionaries().categories);
  await writeJson(outputDir, 'source-registry.json', buildSourceRegistry());
  await writeJson(outputDir, 'duplicate-analysis.json', buildDuplicateReport(dishes));
  await writeJson(outputDir, 'data-quality-profile.json', buildDataQualityProfile(dishes));
  await writeJson(outputDir, 'audit-summary.json', summarize(dishes, mode, sourceHash));
  if (mode === 'live') {
    const checksums = {};
    for (const file of (await fs.readdir(outputDir)).sort()) {
      checksums[file] = sha256(await fs.readFile(path.join(outputDir, file)));
    }
    await writeJson(outputDir, 'checksums.sha256.json', checksums);
  }
  console.log(JSON.stringify({ output_dir: outputDir, export_mode: mode, recipe_count: dishes.length, disposition_counts: summarize(dishes, mode, sourceHash).disposition_counts }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
