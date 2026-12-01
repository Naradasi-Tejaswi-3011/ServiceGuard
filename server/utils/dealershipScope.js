const { ROLES } = require('../config/constants');

const DEALERSHIP_SCOPED_ROLES = new Set([
  ROLES.SERVICE_MANAGER,
  ROLES.ADVISOR,
]);

const isDealershipScopedRole = (user) =>
  DEALERSHIP_SCOPED_ROLES.has(user?.role);

const getAssignedDealershipId = (user) => {
  if (!isDealershipScopedRole(user)) return null;

  const dealershipId = String(user?.dealershipId || '').trim();
  return dealershipId && dealershipId !== 'ALL' ? dealershipId : null;
};

const getDealershipScopeFilter = (user, requestedDealershipId) => {
  if (isDealershipScopedRole(user)) {
    const assignedDealershipId = getAssignedDealershipId(user);
    return assignedDealershipId
      ? { dealershipId: assignedDealershipId }
      : { $and: [{ _id: { $exists: false } }] };
  }

  const dealershipId = String(requestedDealershipId || '').trim();
  return dealershipId && dealershipId.toLowerCase() !== 'all'
    ? { dealershipId }
    : {};
};

const canAccessDealership = (user, dealershipId) =>
  !isDealershipScopedRole(user) ||
  getAssignedDealershipId(user) === dealershipId;

module.exports = {
  canAccessDealership,
  getAssignedDealershipId,
  getDealershipScopeFilter,
  isDealershipScopedRole,
};
