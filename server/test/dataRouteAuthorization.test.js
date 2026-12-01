const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const { after, before, test } = require('node:test');
const User = require('../models/User');
const dataController = require('../controllers/dataController');
const { ROLES } = require('../config/constants');

const originalNodeEnv = process.env.NODE_ENV;
const originalJwtSecret = process.env.JWT_SECRET;
const originalFindById = User.findById;
const originalStatus = dataController.status;
const originalDictionary = dataController.dictionary;
const originalSeed = dataController.seed;
const originalReset = dataController.reset;
const jwtSecret = 'serviceguard-test-jwt-secret';
let server;
let baseUrl;

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = jwtSecret;

User.findById = (id) => ({
  select: async () => ({ _id: id, role: id }),
});

for (const action of ['status', 'dictionary', 'seed', 'reset']) {
  dataController[action] = (req, res) =>
    res.status(200).json({ success: true, action });
}

const dataRoutes = require('../routes/data');
const app = express();
app.use(dataRoutes);

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

  User.findById = originalFindById;
  dataController.status = originalStatus;
  dataController.dictionary = originalDictionary;
  dataController.seed = originalSeed;
  dataController.reset = originalReset;

  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

const callRoute = async (path, { role, method = 'GET' } = {}) => {
  const headers = {};
  if (role) {
    headers.Authorization = `Bearer ${jwt.sign({ id: role }, jwtSecret)}`;
  }
  return fetch(`${baseUrl}${path}`, { method, headers });
};

test('data status and dictionary require an approved read role', async () => {
  for (const path of ['/status', '/dictionary']) {
    assert.equal((await callRoute(path)).status, 401, `${path} should require login`);
    assert.equal(
      (await callRoute(path, { role: ROLES.ADVISOR })).status,
      403,
      `${path} should deny advisors`
    );

    for (const role of [ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ANALYST]) {
      assert.equal(
        (await callRoute(path, { role })).status,
        200,
        `${path} should allow ${role}`
      );
    }
  }
});

test('only admins may seed or reset sample data', async () => {
  for (const path of ['/seed', '/reset']) {
    for (const role of [ROLES.ADVISOR, ROLES.SERVICE_MANAGER, ROLES.ANALYST]) {
      assert.equal(
        (await callRoute(path, { role, method: 'POST' })).status,
        403,
        `${path} should deny ${role}`
      );
    }
  }
});
