import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);
const root = process.cwd();

test('seed audit export is non-destructive and dispositioned', async () => {
  const outputDir = await mkdtemp(path.join(os.tmpdir(), 'randomeal-content-audit-'));
  try {
    await execFileAsync(process.execPath, ['scripts/content-audit.mjs', '--source=seed', `--out=${outputDir}`], { cwd: root });
    const snapshot = JSON.parse(await readFile(path.join(outputDir, 'existing-dishes.json'), 'utf8'));
    const summary = JSON.parse(await readFile(path.join(outputDir, 'audit-summary.json'), 'utf8'));
    const audit = JSON.parse(await readFile(path.join(outputDir, 'recipe-audit.json'), 'utf8'));
    assert.equal(snapshot.dishes.length, 34);
    assert.deepEqual(snapshot.destructive_operations, []);
    assert.equal(summary.disposition_counts.verify_human, 34);
    assert.equal(summary.disposition_counts.migrate, 0);
    assert.equal(audit.every((recipe) => ['migrate', 'fix', 'verify_human', 'exclude'].includes(recipe.disposition)), true);
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('external candidate snapshot preserves source and review gates', async () => {
  const source = JSON.parse(await readFile(path.join(root, 'data/content-audit/external-wikibooks-recipe-candidates.json'), 'utf8'));
  assert.ok(source.candidate_count > 0);
  assert.equal(source.candidates.every((recipe) => recipe.source_url.startsWith('https://en.wikibooks.org/wiki/')), true);
  assert.equal(source.candidates.every((recipe) => recipe.source_revision_id !== null), true);
  assert.equal(source.candidates.every((recipe) => recipe.source_license.includes('CC-BY-SA-4.0')), true);
  assert.equal(source.candidates.every((recipe) => recipe.audit.disposition === 'verify_human'), true);
});

test('source research keeps coverage priorities and labels explicit', async () => {
  const research = JSON.parse(await readFile(path.join(root, 'data/content-audit/source-research.json'), 'utf8'));
  const registry = JSON.parse(await readFile(path.join(root, 'data/content-audit/source-registry.json'), 'utf8'));
  const registryKeys = new Set(registry.map((source) => source.key));
  const priorityKeys = Object.values(research.priority_bands).flat();
  assert.deepEqual(research.coverage_policy.existing_label_enum, ['usual', 'vegetarian', 'vegan']);
  assert.equal(new Set(priorityKeys).size, priorityKeys.length);
  assert.equal(priorityKeys.every((key) => registryKeys.has(key)), true);
  assert.equal(research.sources.every((source) => source.key && source.decision), true);
});

test('open source snapshots preserve counts, labels, and compressed artifact metadata', async () => {
  const adam = JSON.parse(await readFile(path.join(root, 'data/content-audit/external-adam-source-summary.json'), 'utf8'));
  const forkRecipe = JSON.parse(await readFile(path.join(root, 'data/content-audit/external-forkrecipe-source-summary.json'), 'utf8'));
  const adamCandidates = await readFile(path.join(root, 'data/content-audit/external-adam-recipe-candidates.jsonl.gz'));
  assert.equal(adam.recipe_count, 54843);
  assert.equal(adam.structured_candidate_count, 54843);
  assert.equal(adam.existing_label_counts.usual, 54843);
  assert.equal(adam.candidate_artifact, 'external-adam-recipe-candidates.jsonl.gz');
  assert.deepEqual([...adamCandidates.subarray(0, 2)], [0x1f, 0x8b]);
  assert.equal(forkRecipe.recipe_count, 915);
  assert.equal(forkRecipe.structured_candidate_count, 915);
  assert.deepEqual(forkRecipe.existing_label_counts, { usual: 647, vegan: 180, vegetarian: 88 });
});

test('USDA intake preserves the complete MyPlate index and separate FDC enrichment scope', async () => {
  const myPlate = JSON.parse(await readFile(path.join(root, 'data/content-audit/external-myplate-food-source-summary.json'), 'utf8'));
  const myPlateIndex = JSON.parse(await readFile(path.join(root, 'data/content-audit/external-myplate-food-recipe-index.json'), 'utf8'));
  const foodData = JSON.parse(await readFile(path.join(root, 'data/content-audit/external-fooddata-central-source-summary.json'), 'utf8'));
  const foodDataIndex = JSON.parse(await readFile(path.join(root, 'data/content-audit/external-fooddata-central-ingredient-index.json'), 'utf8'));
  assert.equal(myPlate.claimed_recipe_count, 1072);
  assert.equal(myPlate.indexed_recipe_count, 1072);
  assert.equal(myPlate.candidate_count, 0);
  assert.equal(myPlate.collection_mode, 'index_only');
  assert.equal(myPlateIndex.records.length, 1072);
  assert.equal(new Set(myPlateIndex.records.map((record) => record.source_url)).size, 1072);
  assert.equal(foodData.recipe_count, 0);
  assert.equal(foodData.ingredient_record_count, 363);
  assert.equal(foodDataIndex.records.length, 363);
  assert.equal(foodData.source.license, 'CC0-1.0');
  assert.equal(foodDataIndex.records.every((record) => record.fdc_id && record.canonical_name), true);
  assert.equal(foodDataIndex.records.every((record) => !record.nutrients_per_100g.energy_kcal || record.nutrients_per_100g.energy_kcal.unit === 'kcal'), true);
});

test('consolidated audit covers every source and writes steps separately', async () => {
  const summary = JSON.parse(await readFile(path.join(root, 'data/content-audit/global-content-audit-summary.json'), 'utf8'));
  const audit = JSON.parse(await readFile(path.join(root, 'data/content-audit/all-recipe-audit.json'), 'utf8'));
  const stepsSummary = JSON.parse(await readFile(path.join(root, 'data/content-audit/all-recipe-steps-summary.json'), 'utf8'));
  const ingredientDictionary = JSON.parse(await readFile(path.join(root, 'data/content-audit/ingredient-dictionary-all.json'), 'utf8'));
  const unitDictionary = JSON.parse(await readFile(path.join(root, 'data/content-audit/unit-dictionary-all.json'), 'utf8'));
  const stepsArtifact = await readFile(path.join(root, 'data/content-audit/all-recipe-steps.jsonl.gz'));
  assert.equal(summary.recipe_count, 58904);
  assert.equal(summary.full_recipe_count, 57831);
  assert.equal(summary.not_collected_recipe_count, 1072);
  assert.equal(summary.missing_step_recipe_count, 1);
  assert.equal(summary.duplicate_recipe_id_count, 0);
  assert.deepEqual(summary.source_recipe_counts, {
    'legacy-seed': 34,
    'wikibooks-cookbook': 2040,
    'forkrecipe-recipes': 915,
    'open-recipe-archive-adambouhmad': 54843,
    'myplate-food-archive': 1072,
  });
  assert.equal(summary.disposition_counts.verify_human, 58903);
  assert.equal(audit.length, 58904);
  assert.equal(audit.filter(row => row.name.includes('\uFFFD')).length, 0);
  assert.equal(new Set(audit.map((recipe) => recipe.id)).size, 58904);
  assert.equal(audit.filter((recipe) => recipe.step_status === 'full').length, 57831);
  assert.equal(audit.filter((recipe) => recipe.step_status === 'not_collected').length, 1072);
  assert.equal(stepsSummary.step_artifact, 'all-recipe-steps.jsonl.gz');
  assert.equal(stepsSummary.step_count, 325751);
  const bicol = audit.find(row => row.id === 'wikibooks-464385');
  assert.equal(bicol.step_status, 'missing');
  assert.equal(bicol.disposition, 'exclude');
  assert.ok(bicol.flags.includes('missing_steps'));
  let count = 0;
  const seen = new Set();
  for (const line of gunzipSync(stepsArtifact).toString('utf8').trim().split('\n')) {
    assert.ok(!line.includes('\uFFFD'));
    const row = JSON.parse(line);
    seen.add(row.recipe_id);
    if (row.source_key === 'myplate-food-archive') {
      assert.equal(row.steps, null);
      assert.equal(row.step_status, 'not_collected');
      continue;
    }
    assert.ok(row.steps.every(step => step.text.trim()));
    assert.equal(row.step_count, row.steps.length);
    assert.equal(row.step_status, row.steps.length ? 'full' : 'missing');
    count += row.steps.length;
  }
  assert.equal(seen.size, audit.length);
  assert.equal(count, summary.step_count);
  assert.deepEqual([...stepsArtifact.subarray(0, 2)], [0x1f, 0x8b]);
  assert.equal(ingredientDictionary.length > 110, true);
  assert.equal(unitDictionary.every((unit) => unit.observed_occurrence_count !== undefined), true);
});
