import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { spawn } from 'node:child_process';

const root = process.cwd();
const outputDir = path.join(root, 'data/content-audit');
const myPlateArchiveUrl = 'https://myplate.food/recipes';
const myPlateApiUrl = 'https://myplate.food/api/v1';
const myPlateOriginalUrl = 'https://www.myplate.gov/myplate-kitchen';
const myPlateLicenseUrl = 'https://myplate.food/partners#recipe-licensing';
const fdcUrl = 'https://fdc.nal.usda.gov/';
const fdcDownloadUrl = 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_json_2026-04-30.zip';

const categoryPatterns = [
  ['breakfast', /\b(breakfast|brunch|muffin|pancake|omelet|omelette|oatmeal|granola)\b/i],
  ['dessert', /\b(cake|cookie|pudding|pie|tart|pastry|ice cream|candy|brownie|crisp)\b/i],
  ['beverage', /\b(drink|smoothie|tea|coffee|latte|punch|juice|cocoa)\b/i],
  ['soup', /\b(soup|stew|chowder|bisque|broth|gumbo)\b/i],
  ['salad', /\bsalad\b/i],
  ['bread', /\b(bread|loaf|roll|bun|bagel|naan|roti|pita|focaccia|biscuit|dough)\b/i],
  ['pasta', /\b(pasta|noodle|lasagna|ravioli|spaghetti)\b/i],
  ['sauce', /\b(sauce|salsa|dressing|dip|pesto|gravy)\b/i],
  ['side', /\b(side|vegetable|potato|beans|lentils|rice|grain|couscous)\b/i],
];

const nutrientPatterns = [
  ['energy_kcal', /^energy$/i],
  ['protein_g', /^protein$/i],
  ['fat_g', /^total lipid \(fat\)$/i],
  ['carbohydrate_g', /^carbohydrate, by difference$/i],
  ['fiber_g', /^fiber, total dietary$/i],
  ['sugars_g', /^sugars, total including nlea$/i],
  ['sodium_mg', /^sodium, na$/i],
  ['saturated_fat_g', /^fatty acids, total saturated$/i],
  ['cholesterol_mg', /^cholesterol$/i],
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

function inferCategories(title) {
  const categories = categoryPatterns.filter(([, pattern]) => pattern.test(title)).map(([key]) => key);
  return categories.length ? categories : ['main'];
}

function parseJsonLd(html) {
  const blocks = [...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  const documents = [];
  for (const block of blocks) {
    try {
      documents.push(JSON.parse(block[1]));
    } catch {
      continue;
    }
  }
  const itemList = documents.find((document) => document?.['@type'] === 'ItemList' && Array.isArray(document.itemListElement));
  if (!itemList) throw new Error('MyPlate archive HTML has no recipe ItemList JSON-LD');
  return itemList;
}

async function readZipJson(zipPath) {
  const chunks = [];
  await new Promise((resolve, reject) => {
    const child = spawn('unzip', ['-p', zipPath, '*.json']);
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve() : reject(new Error(`unzip exited with code ${code}`)));
  });
  return Buffer.concat(chunks).toString('utf8');
}

function selectedNutrients(food) {
  const result = {};
  for (const [key, pattern] of nutrientPatterns) {
    const matching = (food.foodNutrients ?? []).filter((nutrient) => pattern.test(nutrient.nutrient?.name ?? ''));
    const item = key === 'energy_kcal'
      ? matching.find((nutrient) => nutrient.nutrient?.unitName === 'kcal') ?? matching[0]
      : matching[0];
    if (item && typeof item.amount === 'number') {
      result[key] = { amount: item.amount, unit: item.nutrient.unitName, nutrient_name: item.nutrient.name };
    }
  }
  return result;
}

async function collectMyPlate(indexPath) {
  const html = await fs.readFile(indexPath, 'utf8');
  const itemList = parseJsonLd(html);
  const records = itemList.itemListElement.map((item, position) => {
    const name = normalizeText(item.name);
    return {
      id: `myplate-food-${slugify(name)}-${position + 1}`,
      position: position + 1,
      name,
      source_key: 'myplate-food-archive',
      source_type: 'independent_archive_of_government_recipe_library',
      source_url: item.url,
      original_library_url: myPlateOriginalUrl,
      source_license: 'underlying-usda-public-domain-claim-plus-archive-layer-license',
      license_url: myPlateLicenseUrl,
      license_status: 'index_only_full_record_requires_bulk_license_and_record_rights_check',
      attribution_required: true,
      share_alike_required: false,
      existing_labels: ['usual'],
      categories: inferCategories(name),
      ingredients: null,
      steps: null,
      audit: {
        flags: ['full_record_not_fetched_due_to_archive_bulk_license_gate', 'archive_layer_rights_requires_review'],
        disposition: 'verify_human',
        confidence: 'high_for_index_identity_low_for_record_content_and_rights',
      },
    };
  });
  const categoryCounts = {};
  const flagCounts = {};
  for (const record of records) {
    for (const category of record.categories) categoryCounts[category] = (categoryCounts[category] ?? 0) + 1;
    for (const flag of record.audit.flags) flagCounts[flag] = (flagCounts[flag] ?? 0) + 1;
  }
  const generatedAt = new Date().toISOString();
  const summary = {
    generated_at: generatedAt,
    source: {
      key: 'myplate-food-archive',
      name: 'MyPlate.food preserved USDA MyPlate Kitchen archive',
      source_url: myPlateArchiveUrl,
      api_url: myPlateApiUrl,
      original_library_url: myPlateOriginalUrl,
      license_url: myPlateLicenseUrl,
      license_status: 'underlying-usda-public-domain-claim-and-independent-archive-layer-requires-verification',
    },
    source_snapshot_sha256: sha256(html),
    claimed_recipe_count: itemList.numberOfItems ?? null,
    indexed_recipe_count: records.length,
    candidate_count: 0,
    existing_label_counts: { usual: records.length },
    category_counts: categoryCounts,
    flag_counts: flagCounts,
    candidate_disposition: 'verify_human',
    collection_mode: 'index_only',
    limitations: [
      'The independent API explicitly excludes systematic bulk mirroring from its free tier; full records were not copied.',
      'The archive claims the underlying USDA recipes are public domain, but its cleaned data, translations, images, and bulk delivery have separate licensing terms.',
      'Individual recipe content requires an approved bulk license or an independently approved USDA export before intake.',
    ],
  };
  await fs.writeFile(path.join(outputDir, 'external-myplate-food-recipe-index.json'), `${JSON.stringify({ generated_at: generatedAt, ...summary, records })}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'external-myplate-food-source-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  return summary;
}

async function collectFoodDataCentral(zipPath) {
  const rawJson = await readZipJson(zipPath);
  const payload = JSON.parse(rawJson);
  const foods = (payload.FoundationFoods ?? []).filter(Boolean);
  const records = foods.map((food) => ({
    fdc_id: food.fdcId,
    canonical_name: normalizeText(food.description),
    data_type: food.dataType,
    food_category: normalizeText(food.foodCategory?.description),
    publication_date: food.publicationDate ?? null,
    nutrients_per_100g: selectedNutrients(food),
    source_food_portions: (food.foodPortions ?? []).length,
  }));
  const normalizedCounts = {};
  for (const record of records) {
    const key = record.canonical_name.toLowerCase();
    normalizedCounts[key] = (normalizedCounts[key] ?? 0) + 1;
  }
  const generatedAt = new Date().toISOString();
  const summary = {
    generated_at: generatedAt,
    source: {
      key: 'usda-fooddata-central',
      name: 'USDA FoodData Central Foundation Foods',
      source_url: fdcUrl,
      download_url: fdcDownloadUrl,
      license: 'CC0-1.0',
      license_url: fdcUrl,
      license_status: 'public_domain_cc0',
      import_policy: 'nutrition_enrichment_only_not_recipe_text_source',
    },
    source_dataset_sha256: sha256(rawJson),
    dataset_date: '2026-04-30',
    recipe_count: 0,
    ingredient_record_count: records.length,
    duplicate_canonical_name_groups: Object.values(normalizedCounts).filter((count) => count > 1).length,
    nutrient_fields_selected: nutrientPatterns.map(([key]) => key),
    artifact: 'external-fooddata-central-ingredient-index.json',
    limitations: [
      'Foundation Foods is a food-composition reference, not a recipe corpus.',
      'Recipe-to-food matching remains an estimate and must preserve the matched FDC id and uncertainty.',
      'Only compact ingredient and selected nutrient fields are stored; the USDA download URL and dataset hash preserve reproducibility.',
    ],
  };
  await fs.writeFile(path.join(outputDir, 'external-fooddata-central-ingredient-index.json'), `${JSON.stringify({ generated_at: generatedAt, source: summary.source, source_dataset_sha256: summary.source_dataset_sha256, records })}\n`, 'utf8');
  await fs.writeFile(path.join(outputDir, 'external-fooddata-central-source-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  return summary;
}

async function main() {
  const args = parseArguments(process.argv);
  const indexPath = args.get('myplate-index');
  const foundationZipPath = args.get('foundation-zip');
  if (!indexPath || !foundationZipPath) throw new Error('--myplate-index and --foundation-zip are required');
  await fs.mkdir(outputDir, { recursive: true });
  const myPlate = await collectMyPlate(path.resolve(String(indexPath)));
  const foodData = await collectFoodDataCentral(path.resolve(String(foundationZipPath)));
  console.log(JSON.stringify({ myplate: { indexed_recipe_count: myPlate.indexed_recipe_count, candidate_count: myPlate.candidate_count }, fooddata: { ingredient_record_count: foodData.ingredient_record_count, recipe_count: foodData.recipe_count } }));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
