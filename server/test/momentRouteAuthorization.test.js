const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const { after, before, test } = require('node:test');
const User = require('../models/User');
const momentController = require('../controllers/momentController');
const { ROLES } = require('../config/constants');

const originalNodeEnv = process.env.NODE_ENV;
const originalJwtSecret = process.env.JWT_SECRET;
const originalFindById = User.findById;
const originalOverview = momentController.getMomentsOverview;
const originalSimulation = momentController.simulateEvent;
const originalSweep = momentController.runPlaybookSweep;
const jwtSecret = 'serviceguard-test-jwt-secret';
let server;
let baseUrl;

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = jwtSecret;

User.findById = (id) => ({
  select: async () => ({ _id: id, role: id }),
});

for (const action of ['getMomentsOverview', 'simulateEvent', 'runPlaybookSweep']) {
  momentController[action] = (req, res) => res.status(200).json({ success: true, action });
}

const momentRoutes = require('../routes/moments');
const app = express();
app.use('/moments', momentRoutes);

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
  momentController.getMomentsOverview = originalOverview;
  momentController.simulateEvent = originalSimulation;
  momentController.runPlaybookSweep = originalSweep;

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

test('customer-level Moments data is unavailable to analysts', async () => {
  assert.equal((await callRoute('/moments')).status, 401);
  assert.equal((await callRoute('/moments', { role: ROLES.ANALYST })).status, 403);
  assert.equal(
	(await callRoute('/moments/simulate', { role: ROLES.ANALYST, method: 'POST' })).status,
	403
  );

  for (const role of [ROLES.ADMIN, ROLES.SERVICE_MANAGER, ROLES.ADVISOR]) {
	assert.equal((await callRoute('/moments', { role })).status, 200);
	assert.equal(
	  (await callRoute('/moments/simulate', { role, method: 'POST' })).status,
	  200
	);
  }
});

test('only managers and admins can run a playbook sweep', async () => {
  for (const role of [ROLES.ADVISOR, ROLES.ANALYST]) {
	assert.equal(
	  (await callRoute('/moments/sweep', { role, method: 'POST' })).status,
	  403
	);
  }

  for (const role of [ROLES.ADMIN, ROLES.SERVICE_MANAGER]) {
	assert.equal(
	  (await callRoute('/moments/sweep', { role, method: 'POST' })).status,
	  200
	);
  }
});
