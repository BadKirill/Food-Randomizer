import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, stat, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { normalizeLiveDish, normalizeDish, buildDuplicateReport, liveSnapshot, privateDirectory } from './content-audit.mjs';
import { parsePage } from './collect-wikibooks-recipes.mjs';
import { inspectSteps, snapshotDigest } from './consolidate-content-audit.mjs';

const recipe = {
  id: 'a', name: 'Rice', ingredients: [{ id: 'i', name: 'Rice', amount: '1', unit: 'cup' }],
  steps: [{ position: 2, text: 'Cook' }, { position: 1, text: 'Rinse' }],
  addGroups: [{ groupKey: 'can_add', options: [{ value: 'Salt' }] }],
};
const copy = { ...recipe, id: 'b', name: '  RICE  ', steps: [...recipe.steps].reverse() };
const edit = { ...recipe, steps: [{ position: 2, text: 'Steam' }, recipe.steps[1]] };

test('measured quantities cannot authorize a license or safety decision', () => {
  const live = normalizeLiveDish(recipe);
  assert.equal(live.audit.disposition, 'verify_human');
  assert.ok(live.audit.flags.some(f => f.code === 'source_or_license_not_recorded'));
  for (const patch of [{ name: '  ' }, { ingredients: [] }, { ingredients: [{ name: '  ' }] }, { steps: [{ text: '  ' }] }]) {
    assert.equal(normalizeLiveDish({ ...recipe, ...patch }).audit.disposition, 'exclude');
  }
  const seed = normalizeDish({ name: 'Rice', ingredients: ['Rice'], preparation: 'Rinse, Cook', addOns: ['Salt'] }, 0);
  const equivalent = normalizeLiveDish({ ...recipe, ingredients: [{ name: 'Rice' }] });
  assert.equal(seed.content_hash, equivalent.content_hash);
  assert.deepEqual(seed.audit, equivalent.audit);
  const detailed = normalizeDish({ name: 'Rice', ingredients: ['Rice'], addOns: ['Salt'] }, 0, new Map([['rice', ['Rinse', 'Cook']]]));
  assert.equal(detailed.content_hash, equivalent.content_hash);
  assert.equal(detailed.audit.disposition, 'verify_human');
});

test('exact content is independent of row IDs and sensitive to recipe details', () => {
  const rows = [recipe, copy].map(normalizeLiveDish);
  assert.deepEqual(buildDuplicateReport(rows).groups.find(g => g.type === 'exact_content')?.recipe_ids, ['a','b']);
  for (const patch of [edit, { addGroups: [] }, ...[{ amount: '2' }, { unit: 'g' }, { optional: true }].map(change => ({ ingredients: [{ ...recipe.ingredients[0], ...change }] }))]) {
    assert.notEqual(normalizeLiveDish({ ...recipe, ...patch }).content_hash, rows[0].content_hash);
  }
});

test('source snapshots detect edits at constant counts and preserve private boundaries', () => {
  const row = { ...recipe, createdById: 'private', history: ['private'], images: [{ id: 'img', imageUrl: 'private', visionPayload: 'private' }] };
  const first = liveSnapshot([row, copy]);
  assert.doesNotMatch(JSON.stringify(first), /private/);
  assert.equal(first.dishes[0].images[0].id, 'img');
  assert.equal(first.dishes[0].steps[0].text, 'Rinse');
  assert.equal(first.sourceHash, liveSnapshot([copy, { ...row, steps: copy.steps }]).sourceHash);
  const ingredients = [{ id: 'b', name: 'salt' }, { id: 'a', name: 'rice' }];
  const withIngredients = items => liveSnapshot([{ ...recipe, ingredients: items }]).sourceHash;
  assert.equal(withIngredients(ingredients), withIngredients([...ingredients].reverse()));
  assert.notEqual(liveSnapshot([recipe]).sourceHash, liveSnapshot([edit]).sourceHash);
  const digest = r => { const hash = snapshotDigest(); hash.add(r); return hash.finish(); };
  assert.notEqual(digest(recipe), digest(edit));
  assert.equal(digest(recipe), digest(recipe));
});

test('blank wiki steps and incomplete instructions cannot count as full', () => {
  const content = '==Ingredients==\n* Rice\n==Procedure==\n# {{empty}}';
  const page = parsePage({ title: 'Cookbook:Rice', revisions: [{ slots: { main: { content } } }] });
  assert.equal(page.parseStatus, 'missing_steps');
  assert.equal(inspectSteps(null).status, 'not_collected');
  assert.equal(inspectSteps(['Rinse', { text: ' \t' }]).status, 'missing');
  assert.deepEqual(inspectSteps([{ text: ' ' }]).steps, []);
});

test('live export refuses existing paths and symlink routes back to the repository', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'private-audit-'));
  try {
    await symlink(process.cwd(), path.join(tmp, 'alias'));
    for (const dest of [undefined, '', true, tmp, process.cwd(), path.join(tmp, 'alias', 'output')]) {
      await assert.rejects(privateDirectory(dest));
    }
    const dest = await privateDirectory(path.join(tmp, 'out'));
    assert.equal((await stat(dest)).mode & 0o777, 0o700);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
