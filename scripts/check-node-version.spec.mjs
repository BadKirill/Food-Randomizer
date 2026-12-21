import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateRuntime } from './check-node-version.mjs';

test('accepts the pinned Node.js and npm versions', () => {
  const result = validateRuntime({
    nodeVersion: '20.19.4',
    packageManagerUserAgent: 'npm/10.8.2 node/v20.19.4 darwin arm64 workspaces/true',
  });

  assert.equal(result.supported, true);
  assert.deepEqual(result.errors, []);
});

test('rejects an older Node.js version', () => {
  const result = validateRuntime({
    nodeVersion: '20.12.1',
    packageManagerUserAgent: 'npm/10.8.2 node/v20.12.1 darwin arm64 workspaces/true',
  });

  assert.equal(result.supported, false);
  assert.match(result.errors[0], /Unsupported Node\.js 20\.12\.1/);
});

test('rejects a package manager version outside the pin', () => {
  const result = validateRuntime({
    nodeVersion: '22.23.1',
    packageManagerUserAgent: 'npm/10.9.8 node/v22.23.1 darwin arm64 workspaces/true',
  });

  assert.equal(result.supported, false);
  assert.match(result.errors[0], /Unsupported package manager npm@10\.9\.8/);
});

test('rejects a missing package manager identity', () => {
  const result = validateRuntime({
    nodeVersion: '22.23.1',
    packageManagerUserAgent: '',
  });

  assert.equal(result.supported, false);
  assert.match(result.errors[0], /Unable to determine the package manager version/);
});
