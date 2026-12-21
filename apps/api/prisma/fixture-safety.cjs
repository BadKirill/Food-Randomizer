function optedIn(env) {
  return env.RANDOMEAL_DISPOSABLE_DB === '1' && ['test', 'development'].includes(env.NODE_ENV);
}

function assertDisposableDatabase(env = process.env) {
  const local = /^postgres(?:ql)?:\/\/(?:[^\s@/?#\\]+@)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/randomeal_test(?:_[a-z0-9_]+)?(?:\?schema=public)?$/;
  if (!optedIn(env) || !local.test(env.DATABASE_URL)) {
    throw new Error('Requires a disposable local randomeal_test database, NODE_ENV=test or development and RANDOMEAL_DISPOSABLE_DB=1.');
  }
}

function testOrigin(env = process.env) {
  if (!optedIn(env) || !/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/?$/.test(env.TEST_API_BASE_URL)) {
    throw new Error('Set a loopback TEST_API_BASE_URL, NODE_ENV=test or development and RANDOMEAL_DISPOSABLE_DB=1.');
  }
  return new URL(env.TEST_API_BASE_URL).origin;
}

module.exports = { assertDisposableDatabase, testOrigin };
