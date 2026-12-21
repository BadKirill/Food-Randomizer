import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const env = { NODE_ENV: 'test', RANDOMEAL_DISPOSABLE_DB: '1', DATABASE_URL: 'postgresql://local:secret@127.0.0.1:5440/randomeal_test_ci?schema=public' };

test('fixture guard requires both opt-in and an isolated local database', async () => {
  const { assertDisposableDatabase } = await import('../apps/api/prisma/fixture-safety.cjs');
  assert.doesNotThrow(() => assertDisposableDatabase(env));
  for (const change of [
    { RANDOMEAL_DISPOSABLE_DB: '' }, { NODE_ENV: 'production' }, { NODE_ENV: '' },
    ...['', 'postgres://localhost/food_randomizer', 'postgres://localhost/randomeal_test/../prod',
      'postgres://remote/randomeal_test', 'postgres://localhost/randomeal_test?host=remote',
      'postgres://localhost/randomeal_test?schema=other', 'postgres://localhost/randomeal_test#foo',
      'postgres://localhost@remote/randomeal_test'].map(DATABASE_URL => ({ DATABASE_URL })),
  ]) assert.throws(() => assertDisposableDatabase({ ...env, ...change }), /disposable/i);
});

test('mocked e2e and real suites are disjoint', () => {
  const matches = file => new RegExp(JSON.parse(readFileSync('apps/api/test/' + file)).testRegex);
  assert.match('/test/app.e2e-spec.ts', matches('jest-e2e.json'));
  assert.doesNotMatch('/test/app.real.e2e-spec.ts', matches('jest-e2e.json'));
  assert.match('/test/app.real.e2e-spec.ts', matches('jest-real-e2e.json'));
  assert.doesNotMatch('/test/app.e2e-spec.ts', matches('jest-real-e2e.json'));
});

test('contract check cannot silently pass without an API', () => {
  const result = spawnSync(process.execPath, ['scripts/test-mobile-api-contract.mjs'], { env, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /TEST_API_BASE_URL/);
});

test('contract guard only accepts an opted-in local origin', async () => {
  const { testOrigin } = await import('../apps/api/prisma/fixture-safety.cjs');
  const origin = 'http://localhost:3100';
  assert.equal(testOrigin({ ...env, TEST_API_BASE_URL: origin + '/' }), origin);
  assert.throws(() => testOrigin({ TEST_API_BASE_URL: origin }));
  for (const url of ['http://example.com', 'http://localhost@remote', origin + '/path', origin + '?redirect=other']) {
    assert.throws(() => testOrigin({ ...env, TEST_API_BASE_URL: url }));
  }
});

test('fixture entry points stop before connecting to a database without consent', () => {
  for (const file of ['apps/api/prisma/seed.js', 'scripts/content-export.real.spec.mjs']) {
    const result = spawnSync(process.execPath, [file], {
      encoding: 'utf8', env: { NODE_ENV: 'test', DATABASE_URL: 'postgresql://user:fixture-secret-canary@127.0.0.1:1/randomeal_test' },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /RANDOMEAL_DISPOSABLE_DB/);
    assert.doesNotMatch(result.stderr, /fixture-secret-canary|PrismaClientInitializationError/);
  }
});
