#!/usr/bin/env node

import { testOrigin } from '../apps/api/prisma/fixture-safety.cjs';

const baseUrl = testOrigin();

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const log = (message) => console.log(`[mobile->api] ${message}`);

const getJson = async (path, init) => {
  const response = await fetch(`${baseUrl}${path}`, { ...init, redirect: 'error' });
  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Expected JSON from ${path}, got: ${text.slice(0, 200)}`);
  }

  return { response, json };
};

(async () => {
  log(`Checking API contract against ${baseUrl}`);

  const health = await getJson('/health');
  assert(health.response.ok, `Health check failed with ${health.response.status}`);
  assert(health.json?.status === 'ok', 'Health payload must include status=ok');

  const anonymousDishes = await getJson('/dishes?archived=all');
  assert(
    anonymousDishes.response.status === 401,
    `/dishes without auth must return 401, got ${anonymousDishes.response.status}`,
  );

  const password = `ContractPass123!${Date.now()}`;
  const auth = await getJson('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `contract-${Date.now()}@randomeal.app`,
      password,
    }),
  });
  assert(auth.response.ok, `/auth/register failed with ${auth.response.status}`);
  assert(typeof auth.json?.token === 'string', 'auth response must include token');

  const dishes = await getJson('/dishes?archived=all', {
    headers: {
      Authorization: `Bearer ${auth.json.token}`,
    },
  });
  assert(dishes.response.ok, `/dishes with auth failed with ${dishes.response.status}`);
  assert(Array.isArray(dishes.json), '/dishes must return an array');

  const random = await getJson('/random?dishType=vegan&cooldownClicks=4');

  const randomOk = random.response.status === 200;
  const noDishes = random.response.status === 404 && random.json?.message === 'No dishes available';

  assert(
    randomOk || noDishes,
    `/random must return 200 or 404 "No dishes available", got ${random.response.status}`,
  );

  if (randomOk) {
    assert(random.json?.dish?.id, 'random response must include dish.id');
    assert(typeof random.json?.dish?.name === 'string', 'random response must include dish.name');
    assert(
      ['usual', 'vegetarian', 'vegan'].includes(random.json?.dish?.dishType),
      'random response has invalid dishType',
    );
  }

  const logout = await getJson('/auth/logout', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.json.token}`,
    },
  });
  assert(logout.response.ok, `/auth/logout failed with ${logout.response.status}`);

  log('Contract checks passed');
})().catch((error) => {
  console.error(`[mobile->api] FAILED: ${error.message}`);
  process.exit(1);
});
