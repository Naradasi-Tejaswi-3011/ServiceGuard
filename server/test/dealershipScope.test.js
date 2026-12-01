const test = require('node:test');
const assert = require('node:assert/strict');
const { ROLES } = require('../config/constants');
const {
  canAccessDealership,
  getAssignedDealershipId,
  getDealershipScopeFilter,
  isDealershipScopedRole,
} = require('../utils/dealershipScope');

test('manager and advisor scope cannot be widened by a requested dealership', () => {
  const manager = { role: ROLES.SERVICE_MANAGER, dealershipId: 'DLR-HYD-01' };
  const advisor = { role: ROLES.ADVISOR, dealershipId: 'DLR-HYD-01' };

  assert.deepEqual(getDealershipScopeFilter(manager, 'DLR-WGL-02'), {
    dealershipId: 'DLR-HYD-01',
  });
  assert.deepEqual(getDealershipScopeFilter(advisor, 'ALL'), {
    dealershipId: 'DLR-HYD-01',
  });
});

test('unassigned manager and advisor accounts receive an impossible scope', () => {
  const unassigned = { role: ROLES.ADVISOR, dealershipId: 'ALL' };

  assert.deepEqual(getDealershipScopeFilter(unassigned), {
    $and: [{ _id: { $exists: false } }],
  });
  assert.equal(getAssignedDealershipId(unassigned), null);
  assert.equal(canAccessDealership(unassigned, 'DLR-HYD-01'), false);
});

test('admin and analyst can request a location or the full network', () => {
  const admin = { role: ROLES.ADMIN, dealershipId: 'DLR-HYD-01' };
  const analyst = { role: ROLES.ANALYST, dealershipId: 'ALL' };

  assert.deepEqual(getDealershipScopeFilter(admin), {});
  assert.deepEqual(getDealershipScopeFilter(analyst, 'DLR-WGL-02'), {
    dealershipId: 'DLR-WGL-02',
  });
  assert.equal(isDealershipScopedRole(analyst), false);
  assert.equal(canAccessDealership(admin, 'DLR-WGL-02'), true);
});
