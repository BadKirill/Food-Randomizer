import '../apps/api/prisma/check-fixtures.cjs';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execute = promisify(execFile);

async function inventory(directory) {
  await execute(process.execPath, ['scripts/content-audit.mjs', '--source=live', '--out=' + directory]);
  const json = async file => JSON.parse(await readFile(path.join(directory, file), 'utf8'));
  const manifest = await json('checksums.sha256.json');
  assert.equal(Object.keys(manifest).length, 10);
  for (const [file, digest] of Object.entries(manifest)) {
    const bytes = await readFile(path.join(directory, file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest);
  }
  const { dishes } = await json('existing-dishes.json');
  const { groups } = await json('duplicate-analysis.json');
  return { dishes, groups, hash: (await json('audit-summary.json')).source_sha256 };
}

test('real read-only inventory retains duplicate and archived rows and detects same-ID edits', async () => {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  const temp = await mkdtemp(path.join(os.tmpdir(), 'catalog-fixture-'));
  const ids = [];
  try {
    for (const archivedAt of [null, new Date()]) {
      const { id } = await prisma.dish.create({ data: {
        name: 'Audit test rice', archivedAt, createdBy: 'private-owner',
        ingredients: { create: [{ name: 'rice', amount: '1', unit: 'cup' }] },
        steps: { create: [{ position: 2, text: 'Cook' }, { position: 1, text: 'Wash' }] },
        addGroups: { create: { groupKey: 'can_add', options: { create: { value: 'salt' } } } },
        images: { create: { imageUrl: 'https://private-image', visionPayload: { value: 'private-vision' } } },
      } });
      ids.push(id);
    }
    const before = await inventory(path.join(temp, 'before'));
    const repeat = await inventory(path.join(temp, 'repeat'));
    assert.equal(before.hash, repeat.hash);
    const rows = before.dishes.filter(row => ids.includes(row.id));
    assert.equal(rows.length, 2);
    assert.equal(rows.filter(row => row.archived_at).length, 1);
    assert.ok(rows.every(row => row.audit.disposition === 'verify_human'));
    assert.deepEqual(rows[0].steps.map(step => step.text), ['Wash', 'Cook']);
    assert.equal(rows[0].add_ons[0].value, 'salt');
    assert.ok(rows[0].images[0].url_sha256);
    assert.doesNotMatch(JSON.stringify(rows), /private-/);
    const duplicates = result => result.groups.some(group => group.type === 'exact_content' && ids.every(id => group.recipe_ids.includes(id)));
    assert.ok(duplicates(before));
    await prisma.dishStep.update({ where: { dishId_position: { dishId: ids[0], position: 2 } }, data: { text: 'Steam' } });
    const after = await inventory(path.join(temp, 'after'));
    assert.notEqual(before.hash, after.hash);
    assert.equal(duplicates(after), false);
    assert.equal(after.dishes.length, before.dishes.length);
  } finally {
    await prisma.dishImage.deleteMany({ where: { dishId: { in: ids } } });
    await prisma.dish.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
    await rm(temp, { recursive: true, force: true });
  }
});
