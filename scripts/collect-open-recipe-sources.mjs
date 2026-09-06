import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';

const root = process.cwd();
const outputDir = path.join(root, 'data/content-audit');
const adamCommit = 'ae3bd2c009a8899dfe63b9166fa98ae3fa8041a8';
const forkRecipeCommit = 'c32255266af39bd77444d39452f3df8088ac8fd9';
const sourceDefinitions = {
  adam: {
    key: 'open-recipe-archive-adambouhmad',
    name: 'Open Recipe Archive by Adam Bouhmad',
    repositoryUrl: 'https://github.com/AdamBouhmad/open-recipe-archive',
    license: 'public-domain-record-level',
    licenseUrl: 'https://github.com/AdamBouhmad/open-recipe-archive#provenance-and-licensing',
  },
  forkrecipe: {
    key: 'forkrecipe-recipes',
    name: 'ForkRecipe Recipes',
    repositoryUrl: 'https://github.com/futurechef/forkrecipe-recipes',
    license: 'CC-BY-SA-4.0',
    licenseUrl: 'https://github.com/futurechef/forkrecipe-recipes/blob/main/LICENSE',
  },
};

const unitAliases = new Map([
  ['g', 'g'], ['gram', 'g'], ['grams', 'g'], ['kg', 'kg'], ['kilogram', 'kg'], ['kilograms', 'kg'],
  ['ml', 'ml'], ['millilitre', 'ml'], ['millilitres', 'ml'], ['milliliter', 'ml'], ['milliliters', 'ml'],
  ['l', 'l'], ['liter', 'l'], ['liters', 'l'], ['litre', 'l'], ['litres', 'l'], ['fl oz', 'fl_oz'],
  ['tsp', 'tsp'], ['teaspoon', 'tsp'], ['teaspoons', 'tsp'], ['tea-spoonful', 'tsp'], ['tea-spoonfuls', 'tsp'],
  ['tbsp', 'tbsp'], ['tablespoon', 'tbsp'], ['tablespoons', 'tbsp'], ['table-spoonful', 'tbsp'], ['table-spoonfuls', 'tbsp'],
  ['cup', 'cup'], ['cups', 'cup'], ['oz', 'oz'], ['ounce', 'oz'], ['ounces', 'oz'], ['lb', 'lb'], ['pound', 'lb'], ['pounds', 'lb'],
  ['pint', 'pint'], ['pints', 'pint'], ['quart', 'quart'], ['quarts', 'quart'], ['gallon', 'gallon'], ['gallons', 'gallon'],
  ['piece', 'piece'], ['pieces', 'piece'], ['measure', 'piece'], ['measures', 'piece'], ['clove', 'piece'], ['cloves', 'piece'],
  ['slice', 'piece'], ['slices', 'piece'], ['can', 'piece'], ['cans', 'piece'], ['package', 'piece'], ['packages', 'piece'],
  ['loaf', 'piece'], ['loaves', 'piece'], ['stalk', 'piece'], ['stalks', 'piece'], ['sprig', 'piece'], ['sprigs', 'piece'],
  ['bunch', 'piece'], ['bunches', 'piece'], ['handful', 'piece'], ['handfuls', 'piece'], ['glass', 'glass'], ['glasses', 'glass'],
  ['pinch', 'pinch'], ['pinches', 'pinch'], ['%','percent'], ['parts', 'parts'],
]);

const amountWords = 'a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter|third|three-quarters|fourth|few|several';
const allergenPatterns = [
  ['cereals_with_gluten', /\b(bread|flour|pasta|noodles?|lasagna|lavash|tortilla|bun|breadcrumbs|pastry|pita|wheat|barley|rye|oat|bulgur|semolina)\b/i],
  ['peanuts', /\b(peanut|peanuts|groundnut|groundnuts)\b/i],
  ['sesame', /\b(sesame|tahini)\b/i],
  ['soya', /\b(soy|soya|tofu|edamame|miso|tempeh|teriyaki|soybean)\b/i],
  ['mustard', /\bmustard\b/i],
  ['milk', /\b(milk|cream|yogurt|cheese|butter|ghee|whey|buttermilk|parmesan|ricotta|feta)\b/i],
  ['eggs', /\b(egg|eggs|yolk|yolks)\b/i],
  ['tree_nuts', /\b(almond|almonds|walnut|walnuts|cashew|cashews|hazelnut|hazelnuts|pistachio|pistachios|pecan|pecans|pine nuts?)\b/i],
  ['fish', /\b(fish|anchovy|anchovies|tuna|salmon|cod|sardine|swordfish|haddock|bonito|fish sauce)\b/i],
  ['crustaceans', /\b(shrimp|prawn|prawns|crab|lobster|crawfish)\b/i],
  ['molluscs', /\b(mussel|mussels|oyster|oysters|squid|octopus|clam|clams|calamari)\b/i],
  ['celery', /\bcelery\b/i],
  ['lupin', /\blupin\b/i],
  ['sulphites', /\b(sulphite|sulfite|wine|brandy|beer|cider)\b/i],
];

const ambiguousPatterns = [
  /\bor\b/i,
  /\band\b/i,
  /\b(optional|if desired|to taste|as needed|as required)\b/i,
  /\b(according to taste|for dusting|for serving|for garnish)\b/i,
];

const categoryPatterns = [
  ['breakfast', /\b(breakfast|brunch|muffin|pancake|omelette|omelet|porridge|toast|cereal)\b/i],
  ['dessert', /\b(dessert|cake|cookie|pudding|pie|tart|pastry|ice cream|gelato|mousse|custard|candy|chocolate|baklava|sweet)\b/i],
  ['beverage', /\b(beverage|drink|cocktail|smoothie|tea|coffee|latte|wine|beer|cordial|punch|juice|kvass|kombucha)\b/i],
  ['soup', /\b(soup|stew|chowder|bisque|broth|consommé|consomme|gumbo)\b/i],
  ['salad', /\bsalad\b/i],
  ['bread', /\b(bread|loaf|roll|bun|bagel|naan|roti|pita|focaccia|brioche|pretzel|biscuit|sourdough|dough)\b/i],
  ['pasta', /\b(pasta|noodle|noodles|lasagna|ravioli|gnocchi|udon|ramen|spaghetti|tagliatelle)\b/i],
  ['dumpling', /\b(dumpling|dumplings|gyoza|pierogi|wonton|wontons|tortellini|ravioli)\b/i],
  ['sauce', /\b(sauce|salsa|spread|dressing|dip|chutney|pesto|paste|gravy|aioli|toum|mayonnaise)\b/i],
  ['side', /\b(side|vegetable|vegetables|potato|potatoes|beans|lentils|rice|grains|couscous)\b/i],
  ['main', /.*/i],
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
  return String(value ?? '').normalize('NFKC').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
}

function slugify(value) {
  return normalizeText(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100);
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function inferCategories(value) {
  const categories = [];
  for (const [key, pattern] of categoryPatterns) {
    if (pattern.test(value)) {
      categories.push(key);
      if (key !== 'main') break;
    }
  }
  return categories.length ? categories : ['main'];
}

function findAllergens(value) {
  return allergenPatterns.filter(([, pattern]) => pattern.test(value)).map(([key]) => key);
}

function parseHistoricalIngredient(value, position) {
  const rawText = normalizeText(value);
  let remainder = rawText;
  let amountText = null;
  const amountMatch = remainder.match(new RegExp(`^((?:${amountWords})(?:\\s+(?:${amountWords}))?|\\d+(?:\\s*[/-]\\s*\\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞])\\b`, 'i'));
  if (amountMatch) {
    amountText = amountMatch[1];
    remainder = remainder.slice(amountMatch[0].length).trim();
  }
  remainder = remainder.replace(/^of\s+(?:a|an)\s+/i, '').replace(/^of\s+/i, '');
  const unitPattern = [...unitAliases.keys()].sort((a, b) => b.length - a.length).map((item) => item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const unitMatch = remainder.match(new RegExp(`^(?:small|large|fine|full|heaped|level|rounded|good|scant|half)\\s+(${unitPattern})(?:\\b|s\\b)`, 'i'))
    ?? remainder.match(new RegExp(`^(${unitPattern})(?:\\b|s\\b)`, 'i'));
  const sourceUnit = unitMatch ? unitMatch[1].toLowerCase() : null;
  const unit = sourceUnit ? unitAliases.get(sourceUnit) : null;
  if (unitMatch) {
    remainder = remainder.slice(unitMatch[0].length).trim().replace(/^of\s+/i, '');
  }
  const name = remainder.replace(/^,\s*/, '').trim();
  const issues = [];
  if (!amountText) issues.push('amount_unparsed_or_missing');
  if (!unit) issues.push('unit_unparsed_or_missing');
  if (!name) issues.push('name_missing');
  if (unit && ['pint', 'quart', 'gallon', 'glass'].includes(unit)) issues.push('historical_volume_requires_review');
  if (ambiguousPatterns.some((pattern) => pattern.test(rawText))) issues.push('ambiguous_ingredient_expression');
  return {
    position,
    raw_text: rawText,
    name,
    amount_text: amountText,
    unit,
    source_unit: sourceUnit,
    optional: /\b(optional|if desired|to taste)\b/i.test(rawText),
    allergen_keys: findAllergens(name),
    issues,
  };
}

function parseHistoricalBody(body) {
  const section = (heading) => {
    const match = body.match(new RegExp(`(?:^|\\n)##\\s+${heading}\\s*\\n([\\s\\S]*?)(?=\\n##\\s|$)`, 'i'));
    return match ? match[1].trim() : '';
  };
  const ingredientText = section('Ingredients');
  const directionText = section('Directions');
  const ingredientLines = ingredientText.split('\n').map((line) => line.match(/^\s*[-*]\s+(.+)$/)?.[1]).filter(Boolean);
  const stepLines = directionText.split('\n').map((line) => line.match(/^\s*\d+\.\s+(.+)$/)?.[1]).filter(Boolean);
  return {
    ingredients: ingredientLines.map((line, index) => parseHistoricalIngredient(line, index + 1)),
    steps: stepLines.map((text, index) => ({ position: index + 1, text: normalizeText(text) })),
  };
}

function buildExistingLabels(tags = []) {
  const lowerTags = tags.map((tag) => normalizeText(tag).toLowerCase());
  if (lowerTags.includes('vegan')) return ['vegan'];
  if (lowerTags.includes('vegetarian')) return ['vegetarian'];
  return ['usual'];
}

function buildFlags({ ingredients, steps, title, historical = false, sourceLabels = [], existingLabels = ['usual'], ratioBased = false }) {
  const flags = [];
  const allIngredientText = ingredients.map((item) => item.name || item.raw_text || '').join(' | ');
  const allergenKeys = [...new Set(ingredients.flatMap((item) => item.allergen_keys ?? []))];
  if (!title?.trim()) flags.push({ code: 'missing_name', severity: 'critical' });
  if (!ingredients.length) flags.push({ code: 'missing_ingredients', severity: 'critical' });
  if (!steps.length) flags.push({ code: 'missing_steps', severity: 'critical' });
  if (ingredients.some((item) => item.amount_text === null || item.unit === null)) flags.push({ code: 'ingredient_amount_or_unit_missing', severity: 'high' });
  if (ingredients.some((item) => item.issues?.includes('ambiguous_ingredient_expression'))) flags.push({ code: 'ambiguous_ingredient_expression', severity: 'high' });
  if (ingredients.some((item) => item.issues?.includes('historical_volume_requires_review'))) flags.push({ code: 'historical_unit_requires_review', severity: 'high' });
  if (ratioBased) flags.push({ code: 'ratio_measurement_requires_serving_conversion', severity: 'high' });
  if (allergenKeys.length) flags.push({ code: 'potential_allergens_unverified', severity: 'high', details: allergenKeys });
  if (/\b(wine|brandy|beer|rum|whiskey|whisky|sake|mirin|liqueur|cognac|vodka|gin)\b/i.test(allIngredientText)) flags.push({ code: 'alcohol_or_age_policy_review', severity: 'high' });
  if (historical) flags.push({ code: 'historical_safety_review_required', severity: 'high' });
  if (!sourceLabels.length) flags.push({ code: 'source_category_missing', severity: 'medium' });
  if (existingLabels.includes('vegan') || existingLabels.includes('vegetarian')) flags.push({ code: 'dietary_claim_requires_human_verification', severity: 'high' });
  const disposition = flags.some((item) => item.severity === 'critical') ? 'exclude' : 'verify_human';
  return { flags, allergenKeys, disposition };
}

function sourceRecordUrl(source, recordPath) {
  const commit = source === 'adam' ? adamCommit : forkRecipeCommit;
  return `https://github.com/${source === 'adam' ? 'AdamBouhmad/open-recipe-archive' : 'futurechef/forkrecipe-recipes'}/blob/${commit}/${recordPath}`;
}

async function readJsonlFiles(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile() && entry.name === 'recipes.jsonl').map((entry) => path.join(directory, entry.name));
  const nested = entries.filter((entry) => entry.isDirectory());
  for (const entry of nested) files.push(...await readJsonlFiles(path.join(directory, entry.name)));
  return files.sort();
}

async function collectAdam(sourceDir) {
  const recipesRoot = path.join(sourceDir, 'collections');
  const files = await readJsonlFiles(recipesRoot);
  const candidates = [];
  const index = [];
  const collectionCounts = {};
  const categoryCounts = {};
  const labelCounts = {};
  const flagCounts = {};
  let ingredientCount = 0;
  let stepCount = 0;
  let sourceContent = '';
  for (const file of files) {
    const relativeCollectionPath = path.relative(recipesRoot, file);
    const collection = relativeCollectionPath.split(path.sep)[0];
    const rawText = await fs.readFile(file, 'utf8');
    sourceContent += `${relativeCollectionPath}\0${rawText}`;
    for (const line of rawText.split('\n').filter(Boolean)) {
      const raw = JSON.parse(line);
      const parsed = parseHistoricalBody(raw.body ?? '');
      const sourceLabels = [...new Set([raw.culture, raw.collection, ...(raw.tags ?? [])].filter(Boolean).map(normalizeText))];
      const existingLabels = buildExistingLabels(raw.tags ?? []);
      const categories = inferCategories(`${raw.title} ${raw.body ?? ''}`);
      const audit = buildFlags({ ingredients: parsed.ingredients, steps: parsed.steps, title: raw.title, historical: true, sourceLabels, existingLabels });
      const sourcePath = `collections/${collection}/recipes/${raw.slug}.md`;
      const candidate = {
        id: `adam-${slugify(collection)}-${slugify(raw.slug)}`,
        name: raw.title,
        description: null,
        source: sourceDefinitions.adam.name,
        source_key: sourceDefinitions.adam.key,
        source_type: 'open_recipe_archive',
        source_record_id: `${collection}:${raw.slug}`,
        source_collection: raw.collection ?? collection,
        source_culture: raw.culture ?? null,
        source_author: raw.author ?? null,
        source_title: raw.source_title ?? null,
        source_year: raw.source_year ?? null,
        source_url: raw.source_url ?? sourceRecordUrl('adam', sourcePath),
        repository_record_url: sourceRecordUrl('adam', sourcePath),
        source_license: raw.license ?? 'public-domain',
        license_url: sourceDefinitions.adam.licenseUrl,
        license_status: 'record_declared_public_domain_requires_jurisdiction_check',
        attribution_required: true,
        share_alike_required: false,
        attribution: `${raw.author ?? 'Unknown author'}; ${raw.source_title ?? 'Unknown source'}; ${raw.source_url ?? sourceRecordUrl('adam', sourcePath)}`,
        source_tags: raw.tags ?? [],
        source_categories: sourceLabels,
        existing_labels: existingLabels,
        dietary_claims: (raw.tags ?? []).filter((tag) => /vegan|vegetarian|gluten-free|halal|kosher|pescatarian/i.test(tag)),
        categories,
        ingredients: parsed.ingredients,
        steps: parsed.steps,
        content_hash: sha256(raw.body ?? ''),
        audit: {
          flags: audit.flags,
          potential_allergen_keys: audit.allergenKeys,
          disposition: audit.disposition,
          confidence: 'high_for_structure_low_for_historical_safety_and_jurisdiction',
        },
      };
      candidates.push(candidate);
      index.push({
        id: candidate.id,
        source_record_id: candidate.source_record_id,
        source_collection: candidate.source_collection,
        source_culture: candidate.source_culture,
        source_url: candidate.source_url,
        repository_record_url: candidate.repository_record_url,
        source_license: candidate.source_license,
        license_status: candidate.license_status,
        existing_labels: candidate.existing_labels,
        source_tags: candidate.source_tags,
        categories: candidate.categories,
        ingredient_count: candidate.ingredients.length,
        step_count: candidate.steps.length,
        flags: candidate.audit.flags.map((flag) => flag.code),
        content_hash: candidate.content_hash,
        disposition: candidate.audit.disposition,
      });
      collectionCounts[collection] = (collectionCounts[collection] ?? 0) + 1;
      for (const category of categories) categoryCounts[category] = (categoryCounts[category] ?? 0) + 1;
      for (const label of existingLabels) labelCounts[label] = (labelCounts[label] ?? 0) + 1;
      for (const flag of audit.flags) flagCounts[flag.code] = (flagCounts[flag.code] ?? 0) + 1;
      ingredientCount += candidate.ingredients.length;
      stepCount += candidate.steps.length;
    }
  }
  return {
    source: sourceDefinitions.adam,
    source_commit: adamCommit,
    source_snapshot_sha256: sha256(sourceContent),
    recipe_count: index.length,
    structured_candidate_count: candidates.filter((recipe) => recipe.ingredients.length && recipe.steps.length).length,
    ingredient_count: ingredientCount,
    step_count: stepCount,
    collection_counts: collectionCounts,
    category_counts: categoryCounts,
    existing_label_counts: labelCounts,
    flag_counts: flagCounts,
    candidates,
    index,
  };
}

function parseForkRecipeModule(source) {
  const exportIndex = source.indexOf('export default');
  if (exportIndex < 0) throw new Error('Recipe module has no default export');
  const objectSource = source.slice(exportIndex + 'export default'.length).trim().replace(/;\s*$/, '');
  return vm.runInNewContext(`(${objectSource})`, Object.create(null), { timeout: 1000 });
}

function parseForkIngredient(raw, position) {
  const name = normalizeText(raw.name);
  const sourceUnit = normalizeText(raw.defaultUnit);
  const unit = unitAliases.get(sourceUnit.toLowerCase()) ?? null;
  const issues = [];
  if (raw.ratioValue === null || raw.ratioValue === undefined) issues.push('amount_unparsed_or_missing');
  if (!unit) issues.push('unit_unparsed_or_missing');
  if (unit && ['percent', 'parts'].includes(unit)) issues.push('ratio_measurement_requires_serving_conversion');
  if (ambiguousPatterns.some((pattern) => pattern.test(name))) issues.push('ambiguous_ingredient_expression');
  return {
    position,
    raw_text: name,
    name,
    amount_text: raw.ratioValue ?? null,
    unit,
    source_unit: sourceUnit || null,
    ratio_value: raw.ratioValue ?? null,
    role: raw.role ?? null,
    substitutions: raw.substitutions ?? [],
    optional: false,
    allergen_keys: findAllergens(name),
    issues,
  };
}

function parseForkRecipe(raw, fileName) {
  const ingredients = (raw.ingredients ?? []).map((ingredient, index) => parseForkIngredient(ingredient, index + 1));
  const steps = (raw.processNodes ?? []).map((node, index) => ({
    position: index + 1,
    action: node.action ?? null,
    input_ids: node.inputs ?? [],
    output_state: node.outputState ?? null,
    text: normalizeText(node.instructions),
  }));
  const sourceLabels = [raw.cuisine, raw.culture, raw.category, ...(raw.tags ?? [])].filter(Boolean).map(normalizeText);
  const existingLabels = buildExistingLabels(raw.tags ?? []);
  const categories = inferCategories(`${raw.title} ${raw.category ?? ''} ${(raw.tags ?? []).join(' ')}`);
  const audit = buildFlags({ ingredients, steps, title: raw.title, sourceLabels, existingLabels, ratioBased: true });
  const recordPath = `recipes/${fileName}`;
  return {
    id: `forkrecipe-${slugify(raw.slug)}`,
    name: raw.title,
    description: raw.description ?? null,
    source: sourceDefinitions.forkrecipe.name,
    source_key: sourceDefinitions.forkrecipe.key,
    source_type: 'structured_open_recipe_collection',
    source_record_id: raw.repoId ?? raw.slug,
    source_url: sourceRecordUrl('forkrecipe', recordPath),
    repository_record_url: sourceRecordUrl('forkrecipe', recordPath),
    source_author: raw.author ?? null,
    source_cuisine: raw.cuisine ?? null,
    source_culture: raw.culture ?? null,
    source_category: raw.category ?? null,
    source_tags: raw.tags ?? [],
    source_license: 'CC-BY-SA-4.0',
    license_url: sourceDefinitions.forkrecipe.licenseUrl,
    license_status: 'repository_declared_recipe_collection_license_requires_attribution_and_share_alike',
    attribution_required: true,
    share_alike_required: true,
    attribution: `${raw.author ?? 'ForkRecipe Kitchen'}; ${sourceRecordUrl('forkrecipe', recordPath)}`,
    existing_labels: existingLabels,
    dietary_claims: (raw.tags ?? []).filter((tag) => /vegan|vegetarian|gluten-free|dairy-free|halal|pescatarian/i.test(tag)),
    categories,
    active_time: raw.activeTime ?? null,
    total_time: raw.totalTime ?? null,
    difficulty: raw.difficulty ?? null,
    measurement_basis: raw.ratioSystem ?? null,
    parent_record_id: raw.parentRepoId ?? null,
    ingredients,
    steps,
    content_hash: sha256(JSON.stringify(raw)),
    audit: {
      flags: audit.flags,
      potential_allergen_keys: audit.allergenKeys,
      disposition: audit.disposition,
      confidence: 'high_for_structure_low_for_safety_and_label_verification',
    },
  };
}

async function collectForkRecipe(sourceDir) {
  const recipesDir = path.join(sourceDir, 'recipes');
  const files = (await fs.readdir(recipesDir)).filter((file) => file.endsWith('.js') && !file.startsWith('_') && file !== 'index.js').sort();
  const candidates = [];
  const index = [];
  const sourceHashes = [];
  const categoryCounts = {};
  const cuisineCounts = {};
  const labelCounts = {};
  const flagCounts = {};
  let ingredientCount = 0;
  let stepCount = 0;
  for (const file of files) {
    const source = await fs.readFile(path.join(recipesDir, file), 'utf8');
    sourceHashes.push(`${file}\0${source}`);
    const raw = parseForkRecipeModule(source);
    const candidate = parseForkRecipe(raw, file);
    candidates.push(candidate);
    index.push({
      id: candidate.id,
      source_record_id: candidate.source_record_id,
      source_url: candidate.source_url,
      source_license: candidate.source_license,
      license_status: candidate.license_status,
      existing_labels: candidate.existing_labels,
      source_cuisine: candidate.source_cuisine,
      source_culture: candidate.source_culture,
      source_category: candidate.source_category,
      source_tags: candidate.source_tags,
      categories: candidate.categories,
      ingredient_count: candidate.ingredients.length,
      step_count: candidate.steps.length,
      flags: candidate.audit.flags.map((flag) => flag.code),
      content_hash: candidate.content_hash,
      disposition: candidate.audit.disposition,
    });
    categoryCounts[candidate.source_category] = (categoryCounts[candidate.source_category] ?? 0) + 1;
    cuisineCounts[candidate.source_cuisine] = (cuisineCounts[candidate.source_cuisine] ?? 0) + 1;
    for (const label of candidate.existing_labels) labelCounts[label] = (labelCounts[label] ?? 0) + 1;
    for (const flag of candidate.audit.flags) flagCounts[flag.code] = (flagCounts[flag.code] ?? 0) + 1;
    ingredientCount += candidate.ingredients.length;
    stepCount += candidate.steps.length;
  }
  return {
    source: sourceDefinitions.forkrecipe,
    source_commit: forkRecipeCommit,
    source_snapshot_sha256: sha256(sourceHashes.join('\n')),
    recipe_count: index.length,
    structured_candidate_count: candidates.filter((recipe) => recipe.ingredients.length && recipe.steps.length).length,
    ingredient_count: ingredientCount,
    step_count: stepCount,
    category_counts: categoryCounts,
    cuisine_counts: cuisineCounts,
    existing_label_counts: labelCounts,
    flag_counts: flagCounts,
    candidates,
    index,
  };
}

async function writeJson(fileName, value, compact = true) {
  await fs.writeFile(path.join(outputDir, fileName), `${compact ? JSON.stringify(value) : JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function writeJsonLinesGzip(fileName, records) {
  const body = `${records.map((record) => JSON.stringify(record)).join('\n')}\n`;
  await fs.writeFile(path.join(outputDir, fileName), gzipSync(body, { level: 9 }));
}

async function main() {
  const args = parseArguments(process.argv);
  const source = String(args.get('source') ?? 'all');
  const sources = source === 'all' ? ['adam', 'forkrecipe'] : source.split(',').map((item) => item.trim());
  if (sources.some((item) => !['adam', 'forkrecipe'].includes(item))) throw new Error('--source must be adam, forkrecipe, or all');
  await fs.mkdir(outputDir, { recursive: true });
  const output = {};
  if (sources.includes('adam')) {
    const sourceDirValue = args.get('adam-dir') ?? args.get('source-dir');
    if (!sourceDirValue) throw new Error('--adam-dir or --source-dir is required for Adam archive');
    const sourceDir = path.resolve(String(sourceDirValue));
    output.adam = await collectAdam(sourceDir);
    const generatedAt = new Date().toISOString();
    await writeJson('external-adam-recipe-index.json', { generated_at: generatedAt, ...output.adam, candidates: undefined });
    await writeJsonLinesGzip('external-adam-recipe-candidates.jsonl.gz', output.adam.candidates);
    await fs.rm(path.join(outputDir, 'external-adam-recipe-candidates.json'), { force: true });
    await writeJson('external-adam-source-summary.json', { generated_at: generatedAt, ...output.adam, candidates: undefined, index: undefined, candidate_artifact: 'external-adam-recipe-candidates.jsonl.gz', candidate_format: 'gzip-compressed-json-lines', candidate_disposition: 'verify_human', label_policy: 'Map only explicit source dietary tags to existing labels; otherwise use usual pending human review.', limitations: ['Historical units and safety require human review.', 'Record-level public-domain claims require jurisdiction and source verification.', 'The repository snapshot is an intake candidate set and is not published product content.'] });
  }
  if (sources.includes('forkrecipe')) {
    const sourceDirValue = args.get('forkrecipe-dir') ?? args.get('source-dir');
    if (!sourceDirValue) throw new Error('--forkrecipe-dir or --source-dir is required for ForkRecipe');
    const sourceDir = path.resolve(String(sourceDirValue));
    output.forkrecipe = await collectForkRecipe(sourceDir);
    const generatedAt = new Date().toISOString();
    await writeJson('external-forkrecipe-recipe-index.json', { generated_at: generatedAt, advertised_recipe_count: 916, ...output.forkrecipe, candidates: undefined });
    await writeJson('external-forkrecipe-recipe-candidates.json', { generated_at: generatedAt, source: output.forkrecipe.source, source_commit: output.forkrecipe.source_commit, source_snapshot_sha256: output.forkrecipe.source_snapshot_sha256, candidate_count: output.forkrecipe.candidates.length, candidates: output.forkrecipe.candidates });
    await writeJson('external-forkrecipe-source-summary.json', { generated_at: generatedAt, ...output.forkrecipe, candidates: undefined, index: undefined, candidate_disposition: 'verify_human', label_policy: 'Map only explicit source dietary tags to existing labels; otherwise use usual pending human review.', limitations: ['Baker ratios and parts are not serving quantities and require conversion.', 'CC BY-SA attribution and share-alike obligations must travel with imported or adapted content.', 'The repository snapshot is an intake candidate set and is not published product content.'] });
  }
  console.log(JSON.stringify(Object.fromEntries(Object.entries(output).map(([key, value]) => [key, { recipe_count: value.recipe_count, structured_candidate_count: value.structured_candidate_count, existing_label_counts: value.existing_label_counts, flag_counts: value.flag_counts }]))));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
