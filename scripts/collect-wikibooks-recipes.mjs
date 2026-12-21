import { pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const outputDir = path.join(root, 'data/content-audit');
const apiUrl = 'https://en.wikibooks.org/w/api.php';
const wikiBaseUrl = 'https://en.wikibooks.org/wiki/';
const licenseUrl = 'https://en.wikibooks.org/wiki/Wikibooks:Copyrights';
let lastRequestAt = 0;
const minimumRequestIntervalMs = 500;

const unitAliases = new Map([
  ['g', 'g'], ['gram', 'g'], ['grams', 'g'], ['kg', 'kg'], ['kilogram', 'kg'], ['kilograms', 'kg'],
  ['ml', 'ml'], ['millilitre', 'ml'], ['millilitres', 'ml'], ['milliliter', 'ml'], ['milliliters', 'ml'],
  ['l', 'l'], ['liter', 'l'], ['liters', 'l'], ['litre', 'l'], ['litres', 'l'], ['fl oz', 'fl_oz'],
  ['tsp', 'tsp'], ['teaspoon', 'tsp'], ['teaspoons', 'tsp'], ['tbsp', 'tbsp'], ['tablespoon', 'tbsp'], ['tablespoons', 'tbsp'],
  ['cup', 'cup'], ['cups', 'cup'], ['oz', 'oz'], ['ounce', 'oz'], ['ounces', 'oz'], ['lb', 'lb'], ['pound', 'lb'], ['pounds', 'lb'],
  ['piece', 'piece'], ['pieces', 'piece'], ['measure', 'piece'], ['measures', 'piece'], ['clove', 'piece'], ['cloves', 'piece'], ['slice', 'piece'], ['slices', 'piece'],
  ['can', 'piece'], ['cans', 'piece'], ['package', 'piece'], ['packages', 'piece'], ['pinch', 'pinch'],
]);

const allergenPatterns = [
  ['cereals_with_gluten', /\b(bread|flour|pasta|noodles?|lasagna|lavash|tortilla|bun|breadcrumbs|pastry|pita|wheat|barley|rye|oat)\b/i],
  ['peanuts', /\b(peanut|peanuts)\b/i],
  ['sesame', /\b(sesame|tahini)\b/i],
  ['soya', /\b(soy|soya|tofu|edamame|miso|tempeh|teriyaki)\b/i],
  ['mustard', /\bmustard\b/i],
  ['milk', /\b(milk|cream|yogurt|cheese|butter|ghee|whey)\b/i],
  ['eggs', /\beggs?\b/i],
  ['tree_nuts', /\b(almonds?|walnuts?|cashews?|hazelnuts?|pistachios?|pecans?)\b/i],
  ['fish', /\b(fish|anchovy|tuna|salmon|cod|sardine)\b/i],
  ['crustaceans', /\b(shrimp|prawn|crab|lobster)\b/i],
  ['molluscs', /\b(mussel|oyster|squid|octopus|clam)\b/i],
  ['celery', /\bcelery\b/i],
  ['lupin', /\blupin\b/i],
  ['sulphites', /\b(sulphite|sulfite)\b/i],
];

const categoryPatterns = [
  ['breakfast', /breakfast/i], ['dessert', /dessert|cake|cookie|pudding|pie|sweet/i], ['soup', /soup|stew/i],
  ['salad', /salad/i], ['beverage', /beverage|drink|cocktail|smoothie|tea|coffee/i], ['bread', /bread|pastry/i],
  ['sauce', /sauce|spread|dressing/i], ['pasta', /pasta|noodle|lasagna/i], ['dumpling', /dumpling|ravioli|pierogi/i],
  ['main', /main|entrée|entree|casserole|curry|roast|burger|sandwich|wrap/i],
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

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function pageUrl(title) {
  return `${wikiBaseUrl}${encodeURIComponent(title.replaceAll(' ', '_'))}`;
}

function cleanWikiText(value) {
  return normalizeText(value
    .replace(/<!--([\s\S]*?)-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{convert\|([^|]+)\|([^|}]+)(?:\|[^|}]*)*\}\}/gi, '$1 $2')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&'));
}

function getSections(content) {
  const lines = String(content ?? '').split('\n');
  const sections = new Map();
  let current = null;
  for (const line of lines) {
    const heading = line.match(/^={2,}\s*(.*?)\s*={2,}\s*$/);
    if (heading) {
      current = normalizeText(heading[1]).toLowerCase();
      sections.set(current, []);
    } else if (current) {
      sections.get(current).push(line);
    }
  }
  return sections;
}

function parseAmount(value) {
  const match = value.match(/^\s*((?:\d+\s+\d+[⁄/]\d+|\d+[⁄/]\d+|\d+\s*[–-]\s*\d+|\d+|[½¼¾⅓⅔⅛⅜⅝⅞]))\s*/);
  return match ? normalizeText(match[1]) : null;
}

function parseIngredient(value, position) {
  const source = normalizeText(value.replace(/^\*+\s*/, '').replace(/^;+\s*/, ''));
  const plain = cleanWikiText(source);
  const amount = parseAmount(plain);
  const withoutAmount = amount ? plain.slice(plain.indexOf(amount) + amount.length).trim() : plain;
  const unitMatch = withoutAmount.match(/^(fl\s+oz|[a-z]+)\b\s*(.*)$/i);
  const unitCandidate = unitMatch ? unitMatch[1].toLowerCase() : null;
  const unit = unitCandidate && unitAliases.has(unitCandidate) ? unitAliases.get(unitCandidate) : null;
  const name = (unit ? unitMatch[2] : withoutAmount).replace(/^,\s*/, '').trim();
  const optional = /\b(optional|if desired|to taste)\b/i.test(source);
  const allergenKeys = allergenPatterns.filter(([, pattern]) => pattern.test(name)).map(([key]) => key);
  const issues = [];
  if (!amount) issues.push('amount_unparsed_or_missing');
  if (amount && !unit) issues.push('unit_unparsed_or_missing');
  if (!name) issues.push('name_missing');
  return {
    position,
    raw_text: source,
    name,
    amount_text: amount,
    unit,
    optional,
    allergen_keys: allergenKeys,
    issues,
  };
}

export function parsePage(page) {
  const categories = (page.categories ?? []).map((item) => item.title.replace(/^Category:/, ''));
  const content = page.revisions?.[0]?.slots?.main?.content ?? '';
  const sections = getSections(content);
  const ingredientLines = sections.get('ingredients') ?? [];
  const procedureLines = sections.get('procedure') ?? sections.get('preparation') ?? sections.get('directions') ?? [];
  const ingredientValues = ingredientLines.filter((line) => /^\s*[*;#]/.test(line) && !/^\s*#/.test(line));
  const stepValues = procedureLines.filter((line) => /^\s*#+\s+/.test(line));
  const ingredients = ingredientValues.map((line, index) => parseIngredient(line, index + 1));
  const steps = stepValues.map((line, index) => ({ position: index + 1, text: cleanWikiText(line.replace(/^\s*#+\s*/, '')) })).filter(step => step.text);
  const sourceLabels = categories.filter((category) => /recipe|vegan|vegetarian|breakfast|dessert|soup|salad|beverage|bread|sauce|pasta|dumpling|main course/i.test(category));
  const dietLabels = categories.filter((category) => /vegan|vegetarian/i.test(category)).map((category) => (/vegan/i.test(category) ? 'vegan' : 'vegetarian'));
  const existingLabels = [...new Set(dietLabels)];
  if (!existingLabels.length) existingLabels.push('usual');
  const categoriesInferred = [...new Set(categoryPatterns.filter(([, pattern]) => pattern.test(`${page.title} ${categories.join(' ')}`)).map(([key]) => key))];
  if (!categoriesInferred.length) categoriesInferred.push('main');
  const allText = ingredients.map((item) => item.name).join(' | ');
  const flags = [];
  if (!ingredients.length) flags.push({ code: 'missing_ingredients', severity: 'high' });
  const complete = steps.length > 0 && steps.length === stepValues.length;
  if (!complete) flags.push({ code: 'missing_steps', severity: 'high' });
  if (ingredients.some((item) => item.issues.length)) flags.push({ code: 'ingredient_parse_needs_review', severity: 'high' });
  const allergenKeys = [...new Set(ingredients.flatMap((item) => item.allergen_keys))];
  if (allergenKeys.length) flags.push({ code: 'potential_allergens_unverified', severity: 'high', details: allergenKeys });
  if (categories.some((category) => /without (cooking time|servings)/i.test(category))) flags.push({ code: 'missing_recipe_metadata', severity: 'medium' });
  if (!content) flags.push({ code: 'source_text_unavailable', severity: 'critical' });
  const parsed = {
    source_page_id: page.pageid,
    source_revision_id: page.revisions?.[0]?.revid ?? null,
    source_title: page.title,
    source_url: pageUrl(page.title),
    source_license: 'CC-BY-SA-4.0-or-compatible-page-license',
    license_url: licenseUrl,
    license_status: 'source_default_text_license_requires_page_check',
    attribution_required: true,
    share_alike_required: true,
    attribution: `Wikibooks contributors; source page ${pageUrl(page.title)}`,
    source_categories: categories,
    source_category_labels: sourceLabels,
    existing_labels: existingLabels,
    dish_type: existingLabels[0],
    categories: categoriesInferred,
    name: page.title.replace(/^Cookbook:/, ''),
    ingredients,
    steps,
    content_hash: sha256(content),
    audit: {
      flags,
      potential_allergen_keys: allergenKeys,
      disposition: 'verify_human',
      confidence: 'high_for_parser_findings_low_for_safety_and_license',
    },
  };
  const parseStatus = ingredients.length && complete ? 'structured_candidate' : ingredients.length ? 'missing_steps' : steps.length ? 'missing_ingredients' : 'unstructured';
  return { parsed, parseStatus, categoryCount: categories.length, wikitextLength: content.length, allText };
}

async function fetchJson(params) {
  const url = `${apiUrl}?${new URLSearchParams(params)}`;
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const waitMs = Math.max(0, minimumRequestIntervalMs - (Date.now() - lastRequestAt));
      if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
      lastRequestAt = Date.now();
      const response = await fetch(url, { headers: { 'User-Agent': 'RandoMeal-content-audit/0.1' }, signal: AbortSignal.timeout(30000) });
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get('retry-after')) || 10 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
        continue;
      }
      if (!response.ok) throw new Error(`Wikibooks API returned ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function collectTitles(maxPages) {
  const titles = [];
  let continuation = {};
  while (true) {
    const response = await fetchJson({ action: 'query', list: 'categorymembers', cmtitle: 'Category:Recipes', cmlimit: 'max', cmtype: 'page', formatversion: '2', format: 'json', ...continuation });
    for (const page of response.query?.categorymembers ?? []) titles.push({ pageid: page.pageid, title: page.title });
    if (maxPages && titles.length >= maxPages) return titles.slice(0, maxPages);
    if (!response.continue) return titles;
    continuation = response.continue;
  }
}

async function collectPages(titleRecords) {
  const pages = [];
  for (let index = 0; index < titleRecords.length; index += 50) {
    const batch = titleRecords.slice(index, index + 50);
    const response = await fetchJson({
      action: 'query',
      titles: batch.map((item) => item.title).join('|'),
      prop: 'categories|revisions',
      cllimit: 'max',
      rvprop: 'content|ids',
      rvslots: 'main',
      formatversion: '2',
      format: 'json',
    });
    pages.push(...(response.query?.pages ?? []));
    if ((index / 50 + 1) % 10 === 0 || index + 50 >= titleRecords.length) console.log(`Fetched ${Math.min(index + 50, titleRecords.length)} of ${titleRecords.length} Wikibooks pages.`);
  }
  return pages;
}

async function writeJson(fileName, value, compact = false) {
  await fs.writeFile(path.join(outputDir, fileName), `${compact ? JSON.stringify(value) : JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function main() {
  const args = parseArguments(process.argv);
  const maxPagesValue = args.get('max-pages');
  const maxPages = maxPagesValue && maxPagesValue !== 'all' ? Number(maxPagesValue) : null;
  if (maxPages !== null && (!Number.isInteger(maxPages) || maxPages < 1)) throw new Error('--max-pages must be a positive integer or all');
  await fs.mkdir(outputDir, { recursive: true });
  const titles = await collectTitles(maxPages);
  const pages = await collectPages(titles);
  const index = [];
  const candidates = [];
  const parseCounts = {};
  let totalWikitextLength = 0;
  for (const page of pages) {
    const result = parsePage(page);
    parseCounts[result.parseStatus] = (parseCounts[result.parseStatus] ?? 0) + 1;
    totalWikitextLength += result.wikitextLength;
    index.push({
      source_page_id: page.pageid,
      source_revision_id: result.parsed.source_revision_id,
      source_title: page.title,
      source_url: pageUrl(page.title),
      license: 'CC-BY-SA-4.0-or-compatible-page-license',
      license_url: licenseUrl,
      license_status: 'source_default_text_license_requires_page_check',
      attribution_required: true,
      share_alike_required: true,
      attribution: `Wikibooks contributors; source page ${pageUrl(page.title)}`,
      source_categories: result.parsed.source_categories,
      source_category_labels: result.parsed.source_category_labels,
      existing_labels: result.parsed.existing_labels,
      parse_status: result.parseStatus,
      ingredient_count: result.parsed.ingredients.length,
      step_count: result.parsed.steps.length,
      flags: result.parsed.audit.flags,
      content_hash: result.parsed.content_hash,
    });
    if (result.parseStatus === 'structured_candidate') candidates.push(result.parsed);
  }
  const generatedAt = new Date().toISOString();
  await writeJson('external-wikibooks-recipe-index.json', { generated_at: generatedAt, source: 'Wikibooks Cookbook', source_url: 'https://en.wikibooks.org/wiki/Cookbook:Recipes', license: 'CC-BY-SA-4.0-or-compatible-page-license', license_url: licenseUrl, recipe_count: index.length, index }, true);
  await writeJson('external-wikibooks-recipe-candidates.json', { generated_at: generatedAt, source: 'Wikibooks Cookbook', source_url: 'https://en.wikibooks.org/wiki/Cookbook:Recipes', license: 'CC-BY-SA-4.0-or-compatible-page-license', license_url: licenseUrl, candidate_count: candidates.length, candidates }, true);
  await writeJson('external-source-summary.json', {
    generated_at: generatedAt,
    source: 'Wikibooks Cookbook',
    source_url: 'https://en.wikibooks.org/wiki/Cookbook:Recipes',
    license: 'CC-BY-SA-4.0-or-compatible-page-license',
    license_url: licenseUrl,
    text_import_rule: 'Keep page URL, page title, source categories, license, attribution, and share-alike metadata with every imported recipe. Do not import images without page-level media license verification.',
    recipe_count: index.length,
    structured_candidate_count: candidates.length,
    parse_status_counts: parseCounts,
    total_wikitext_characters_fetched: totalWikitextLength,
    candidate_disposition: 'verify_human',
    label_policy: 'Map explicit Wikibooks vegan/vegetarian categories to existing dishType labels; map all other pages to existing dishType=usual. Preserve source categories separately.',
    limitations: [
      'The API snapshot is a discovery/import candidate set, not published product content.',
      'Ingredient parsing is conservative and does not infer safety, diet, nutrition, servings, or timing.',
      'The source default text license is recorded, but page-level exceptions and all media licenses require a human check before publication.',
    ],
  });
  console.log(JSON.stringify({ output_dir: outputDir, recipe_count: index.length, structured_candidate_count: candidates.length, parse_status_counts: parseCounts }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
