import { pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { once } from 'node:events';
import { createGunzip, createGzip } from 'node:zlib';

const root = process.cwd();
const outputDir = path.join(root, 'data/content-audit');

function normalizeText(value) {
  return String(value ?? '').normalize('NFKC').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
}

function canonicalKey(value) {
  return normalizeText(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'unclassified';
}

function humanLabel(value) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function snapshotDigest() {
  const hash = crypto.createHash('sha256');
  return {
    add: value => hash.update(JSON.stringify(value)).update('\n'),
    finish: () => hash.digest('hex'),
  };
}

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(path.join(outputDir, fileName), 'utf8'));
}

async function* readGzipJsonLines(fileName) {
  const input = createReadStream(path.join(outputDir, fileName)).pipe(createGunzip()).setEncoding('utf8');
  let remainder = '';
  for await (const chunk of input) {
    remainder += chunk;
    let newlineIndex = remainder.indexOf('\n');
    while (newlineIndex >= 0) {
      const line = remainder.slice(0, newlineIndex).trim();
      remainder = remainder.slice(newlineIndex + 1);
      if (line) yield JSON.parse(line);
      newlineIndex = remainder.indexOf('\n');
    }
  }
  const line = remainder.trim();
  if (line) yield JSON.parse(line);
}

function createJsonlGzipWriter(fileName) {
  const output = createWriteStream(path.join(outputDir, fileName));
  const gzip = createGzip({ level: 9 });
  gzip.pipe(output);
  return {
    async write(value) {
      if (!gzip.write(`${JSON.stringify(value)}\n`)) await once(gzip, 'drain');
    },
    async close() {
      gzip.end();
      await once(output, 'finish');
    },
  };
}

export function inspectSteps(raw) {
  if (raw === null) return { steps: null, status: 'not_collected' };
  const steps = normalizeSteps(raw).filter(step => step.text);
  return { steps, status: steps.length && steps.length === raw.length ? 'full' : 'missing' };
}

function normalizeSteps(steps) {
  return (steps ?? []).map((step, index) => {
    if (!step) return { position: index + 1, text: '' };
    if (typeof step === 'string') return { position: index + 1, text: normalizeText(step) };
    const normalized = {
      position: step.position ?? index + 1,
      text: normalizeText(step.text ?? step.instructions ?? ''),
    };
    if (step.action !== undefined) normalized.action = step.action;
    if (step.input_ids !== undefined) normalized.input_ids = step.input_ids;
    if (step.output_state !== undefined) normalized.output_state = step.output_state;
    return normalized;
  });
}

function flagsFromAudit(audit) {
  return (audit?.flags ?? []).map((flag) => typeof flag === 'string' ? flag : flag.code).filter(Boolean);
}

function adaptSeedDish(dish) {
  return {
    id: dish.id,
    source_key: 'legacy-seed',
    source_type: dish.source_type,
    name: dish.name,
    source_url: dish.source_url,
    existing_labels: dish.existing_labels,
    categories: dish.categories,
    source_categories: [],
    ingredients: dish.ingredients,
    add_ons: dish.add_ons,
    steps: dish.steps,
    audit: dish.audit,
  };
}

function adaptWikibooksRecipe(recipe) {
  return {
    id: `wikibooks-${recipe.source_page_id}`,
    source_key: 'wikibooks-cookbook',
    source_type: 'open_licensed_reference',
    name: recipe.name,
    source_url: recipe.source_url,
    existing_labels: recipe.existing_labels,
    categories: recipe.categories,
    source_categories: recipe.source_categories,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    audit: recipe.audit,
  };
}

function adaptIndexedMyPlateRecipe(recipe) {
  return {
    id: recipe.id,
    source_key: 'myplate-food-archive',
    source_type: recipe.source_type,
    name: recipe.name,
    source_url: recipe.source_url,
    existing_labels: recipe.existing_labels,
    categories: recipe.categories,
    source_categories: [],
    ingredients: null,
    steps: null,
    audit: recipe.audit,
  };
}

function addSourceValue(entry, sourceKey) {
  if (!entry.source_keys.includes(sourceKey)) entry.source_keys.push(sourceKey);
}

function ensureIngredient(map, ingredient, recipe, includeUnit = true) {
  const name = normalizeText(ingredient.name ?? ingredient.raw_text ?? ingredient.value);
  if (!name) return;
  const key = ingredient.canonical_key || canonicalKey(name);
  const current = map.get(key) ?? {
    key,
    canonical_name: name,
    aliases: [],
    allergen_keys: [],
    unit_keys: [],
    source_recipe_ids: [],
    source_keys: [],
    observed_occurrence_count: 0,
    verification_status: 'unverified',
    dietary_status: 'unknown',
    category: 'unclassified',
  };
  if (!current.aliases.includes(name)) current.aliases.push(name);
  if (!current.source_recipe_ids.includes(recipe.id)) current.source_recipe_ids.push(recipe.id);
  addSourceValue(current, recipe.source_key);
  current.observed_occurrence_count += 1;
  for (const allergen of ingredient.allergen_keys ?? []) {
    if (!current.allergen_keys.includes(allergen)) current.allergen_keys.push(allergen);
  }
  if (includeUnit) {
    const unit = normalizeText(ingredient.unit);
    const unitKey = unit || 'unparsed';
    if (!current.unit_keys.includes(unitKey)) current.unit_keys.push(unitKey);
  }
  map.set(key, current);
}

function ensureObservedTaxonomy(map, key, sourceKey, recipeId) {
  const entry = map.get(key) ?? {
    key,
    label: humanLabel(key),
    observed_recipe_count: 0,
    source_keys: [],
  };
  entry.observed_recipe_count += 1;
  addSourceValue(entry, sourceKey);
  if (!entry.recipe_ids) entry.recipe_ids = [];
  if (entry.recipe_ids.length < 5000 && !entry.recipe_ids.includes(recipeId)) entry.recipe_ids.push(recipeId);
  map.set(key, entry);
}

function ensureUnit(map, key, sourceKey, recipeId) {
  const unitMeta = {
    fl_oz: ['fluid ounce', 'volume', false],
    pint: ['pint', 'historical_volume', false],
    quart: ['quart', 'historical_volume', false],
    gallon: ['gallon', 'historical_volume', false],
    glass: ['glass', 'qualitative_volume', false],
    percent: ['percent', 'ratio', false],
    parts: ['parts', 'ratio', false],
    unparsed: ['Unparsed or missing', 'unknown', false],
  };
  const current = map.get(key) ?? {
    key,
    label: unitMeta[key]?.[0] ?? humanLabel(key),
    dimension: unitMeta[key]?.[1] ?? 'unknown',
    allowed_for_import: unitMeta[key]?.[2] ?? false,
    observed_recipe_count: 0,
    observed_occurrence_count: 0,
    source_keys: [],
  };
  current.recipe_ids ??= [];
  if (!current.recipe_ids.includes(recipeId)) {
    current.recipe_ids.push(recipeId);
    current.observed_recipe_count += 1;
  }
  current.observed_occurrence_count += 1;
  addSourceValue(current, sourceKey);
  if (!current.recipe_ids) current.recipe_ids = [];
  if (current.recipe_ids.length < 5000 && !current.recipe_ids.includes(recipeId)) current.recipe_ids.push(recipeId);
  map.set(key, current);
}

function ensureAllergen(map, key, sourceKey, recipeId, ingredientCount) {
  const current = map.get(key) ?? {
    key,
    label: humanLabel(key),
    verification_required: true,
    unknown_is_not_safe: true,
    observed_recipe_count: 0,
    observed_ingredient_count: 0,
    source_keys: [],
  };
  current.recipe_ids ??= [];
  if (!current.recipe_ids.includes(recipeId)) {
    current.recipe_ids.push(recipeId);
    current.observed_recipe_count += 1;
  }
  current.observed_ingredient_count += ingredientCount;
  addSourceValue(current, sourceKey);
  map.set(key, current);
}

async function main() {
  const [seed, wikibooks, forkRecipe, myPlate, legacyAllergens, legacyUnits, legacyCategories, foodData] = await Promise.all([
    readJson('existing-dishes.json'),
    readJson('external-wikibooks-recipe-candidates.json'),
    readJson('external-forkrecipe-recipe-candidates.json'),
    readJson('external-myplate-food-recipe-index.json'),
    readJson('allergen-dictionary.json'),
    readJson('unit-dictionary.json'),
    readJson('category-dictionary.json'),
    readJson('external-fooddata-central-ingredient-index.json'),
  ]);
  const ingredientMap = new Map();
  const allergenMap = new Map(legacyAllergens.map((entry) => [entry.key, { ...entry, observed_recipe_count: 0, observed_ingredient_count: 0, source_keys: [] }]));
  const unitMap = new Map(legacyUnits.map((entry) => [entry.key, { ...entry, observed_recipe_count: 0, observed_occurrence_count: 0, source_keys: [] }]));
  const categoryMap = new Map(legacyCategories.map((entry) => [entry.key, { ...entry, observed_recipe_count: 0, source_keys: [] }]));
  const auditRecords = [];
  const sourceRecipeCounts = {};
  const sourceDispositionCounts = {};
  const sourceStepCounts = {};
  const sourceStepStatusCounts = {};
  const sourceCategoryCounts = {};
  const recipeIds = new Set();
  const stepsWriter = createJsonlGzipWriter('all-recipe-steps.jsonl.gz');
  let totalIngredientCount = 0;
  let totalStepCount = 0;
  let duplicateRecipeIds = 0;

  const digest = snapshotDigest();
  digest.add([legacyAllergens, legacyUnits, legacyCategories, foodData.records]);
  const processRecipe = async (recipe, source = recipe) => {
    digest.add(source);
    if (recipeIds.has(recipe.id)) duplicateRecipeIds += 1;
    recipeIds.add(recipe.id);
    const ingredients = recipe.ingredients ?? [];
    const addOns = recipe.add_ons ?? [];
    const { steps, status } = inspectSteps(recipe.steps);
    const flags = flagsFromAudit(recipe.audit);
    if (status === 'missing' && !flags.includes('missing_steps')) flags.push('missing_steps');
    const disposition = status === 'missing' ? 'exclude' : recipe.audit?.disposition ?? 'verify_human';
    sourceRecipeCounts[recipe.source_key] = (sourceRecipeCounts[recipe.source_key] ?? 0) + 1;
    sourceDispositionCounts[recipe.source_key] ??= {};
    sourceDispositionCounts[recipe.source_key][disposition] = (sourceDispositionCounts[recipe.source_key][disposition] ?? 0) + 1;
    sourceStepCounts[recipe.source_key] ??= 0;
    sourceStepCounts[recipe.source_key] += steps?.length ?? 0;
    sourceStepStatusCounts[recipe.source_key] ??= {};
    sourceStepStatusCounts[recipe.source_key][status] = (sourceStepStatusCounts[recipe.source_key][status] ?? 0) + 1;
    totalIngredientCount += ingredients.length;
    totalStepCount += steps?.length ?? 0;
    for (const ingredient of ingredients) {
      ensureIngredient(ingredientMap, ingredient, recipe);
      const ingredientAllergens = ingredient.allergen_keys ?? [];
      for (const allergen of ingredientAllergens) ensureAllergen(allergenMap, allergen, recipe.source_key, recipe.id, 1);
      ensureUnit(unitMap, normalizeText(ingredient.unit) || 'unparsed', recipe.source_key, recipe.id);
    }
    for (const addOn of addOns) {
      ensureIngredient(ingredientMap, { name: addOn.value, allergen_keys: addOn.allergen_keys, unit: null }, recipe, false);
      for (const allergen of addOn.allergen_keys ?? []) ensureAllergen(allergenMap, allergen, recipe.source_key, recipe.id, 1);
    }
    for (const category of recipe.categories ?? []) {
      const key = canonicalKey(category);
      ensureObservedTaxonomy(categoryMap, key, recipe.source_key, recipe.id);
      sourceCategoryCounts[recipe.source_key] ??= {};
      sourceCategoryCounts[recipe.source_key][key] = (sourceCategoryCounts[recipe.source_key][key] ?? 0) + 1;
    }
    await stepsWriter.write({
      recipe_id: recipe.id,
      source_key: recipe.source_key,
      name: recipe.name,
      source_url: recipe.source_url ?? null,
      step_status: status,
      step_count: steps?.length ?? null,
      steps,
      disposition,
    });
    auditRecords.push({
      id: recipe.id,
      source_key: recipe.source_key,
      source_type: recipe.source_type,
      name: recipe.name,
      source_url: recipe.source_url ?? null,
      existing_labels: recipe.existing_labels ?? ['usual'],
      categories: recipe.categories ?? [],
      source_categories: recipe.source_categories ?? [],
      ingredient_count: ingredients.length,
      add_on_count: addOns.length,
      step_count: steps?.length ?? null,
      step_status: status,
      flags,
      potential_allergen_keys: recipe.audit?.potential_allergen_keys ?? [],
      disposition,
    });
  };

  for (const dish of seed.dishes) await processRecipe(adaptSeedDish(dish), dish);
  for (const recipe of wikibooks.candidates) await processRecipe(adaptWikibooksRecipe(recipe), recipe);
  for (const recipe of forkRecipe.candidates) await processRecipe({ ...recipe, source_key: recipe.source_key ?? 'forkrecipe-recipes' });
  for await (const recipe of readGzipJsonLines('external-adam-recipe-candidates.jsonl.gz')) await processRecipe(recipe);
  for (const recipe of myPlate.records) await processRecipe(adaptIndexedMyPlateRecipe(recipe), recipe);
  await stepsWriter.close();

  const fdcByKey = new Map();
  for (const record of foodData.records) {
    const key = canonicalKey(record.canonical_name);
    const ids = fdcByKey.get(key) ?? [];
    ids.push(record.fdc_id);
    fdcByKey.set(key, ids);
  }
  const ingredients = [...ingredientMap.values()].map((entry) => ({
    ...entry,
    aliases: entry.aliases.sort(),
    allergen_keys: entry.allergen_keys.sort(),
    unit_keys: entry.unit_keys.sort(),
    source_recipe_ids: entry.source_recipe_ids.sort(),
    source_keys: entry.source_keys.sort(),
    fooddata_central_ids: fdcByKey.get(entry.key) ?? [],
  })).sort((left, right) => left.key.localeCompare(right.key));
  const allergens = [...allergenMap.values()].map((entry) => ({ ...entry, source_keys: entry.source_keys.sort(), recipe_ids: undefined })).sort((left, right) => left.key.localeCompare(right.key));
  const units = [...unitMap.values()].map((entry) => ({ ...entry, source_keys: entry.source_keys.sort(), recipe_ids: undefined })).sort((left, right) => left.key.localeCompare(right.key));
  const categories = [...categoryMap.values()].map((entry) => ({ ...entry, source_keys: entry.source_keys.sort(), recipe_ids: undefined })).sort((left, right) => left.key.localeCompare(right.key));
  const fullRecipeCount = Object.values(sourceStepStatusCounts).reduce((sum, counts) => sum + (counts.full ?? 0), 0);
  const notCollectedRecipeCount = Object.values(sourceStepStatusCounts).reduce((sum, counts) => sum + (counts.not_collected ?? 0), 0);
  const summary = {
    generated_at: new Date().toISOString(),
    source_snapshot_hash: digest.finish(),
    recipe_count: auditRecords.length,
    full_recipe_count: fullRecipeCount,
    not_collected_recipe_count: notCollectedRecipeCount,
    missing_step_recipe_count: auditRecords.filter((record) => record.step_status === 'missing').length,
    ingredient_occurrence_count: totalIngredientCount,
    step_count: totalStepCount,
    duplicate_recipe_id_count: duplicateRecipeIds,
    source_recipe_counts: sourceRecipeCounts,
    source_disposition_counts: sourceDispositionCounts,
    source_step_counts: sourceStepCounts,
    source_step_status_counts: sourceStepStatusCounts,
    source_category_counts: sourceCategoryCounts,
    disposition_counts: auditRecords.reduce((counts, record) => {
      counts[record.disposition] = (counts[record.disposition] ?? 0) + 1;
      return counts;
    }, {}),
    step_artifact: 'all-recipe-steps.jsonl.gz',
    dictionary_artifacts: {
      ingredients: 'ingredient-dictionary-all.json',
      allergens: 'allergen-dictionary-all.json',
      units: 'unit-dictionary-all.json',
      categories: 'category-dictionary-all.json',
    },
    limitations: [
      'MyPlate.food records are represented as index-only because full-record bulk mirroring requires a license; their steps have step_status not_collected.',
      'Allergen matches and diet labels remain review candidates, not publication approval.',
      'Categories are normalized product facets; source category labels remain attached to audit records.',
    ],
  };
  await fs.writeFile(path.join(outputDir, 'all-recipe-audit.json'), `${JSON.stringify(auditRecords)}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'ingredient-dictionary-all.json'), `${JSON.stringify(ingredients, null, 2)}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'allergen-dictionary-all.json'), `${JSON.stringify(allergens, null, 2)}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'unit-dictionary-all.json'), `${JSON.stringify(units, null, 2)}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'category-dictionary-all.json'), `${JSON.stringify(categories, null, 2)}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'all-recipe-steps-summary.json'), `${JSON.stringify({ ...summary, step_status_counts: auditRecords.reduce((counts, record) => { counts[record.step_status] = (counts[record.step_status] ?? 0) + 1; return counts; }, {}) }, null, 2)}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'global-content-audit-summary.json'), `${JSON.stringify({ ...summary, audit_artifact: 'all-recipe-audit.json' }, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ recipe_count: summary.recipe_count, full_recipe_count: summary.full_recipe_count, not_collected_recipe_count: summary.not_collected_recipe_count, ingredient_occurrence_count: summary.ingredient_occurrence_count, step_count: summary.step_count, dictionary_sizes: { ingredients: ingredients.length, allergens: allergens.length, units: units.length, categories: categories.length } }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
