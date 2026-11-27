import React from 'react';
import { useAuth } from '../hooks/useAuth';

/**
 * useRole - Helper hook to check user role
 */
export function useRole() {
  const { role } = useAuth();
  return role;
}

/**
 * RoleGuard - Wrapper to restrict page access by role
 * Usage: <RoleGuard allowedRoles={['ADMIN', 'SERVICE_MANAGER']}><Page /></RoleGuard>
 */
export function RoleGuard({ allowedRoles = [], children, fallback = null }) {
  const role = useRole();

  if (!role) {
	return <div className="p-6 text-red-600">Error: No role found</div>;
  }

  const isAllowed = allowedRoles.includes(role);

  if (!isAllowed) {
	return (
	  fallback || (
		<div className="p-6 text-center">
		  <p className="text-red-600 font-semibold">Access Denied</p>
		  <p className="text-sm text-slate-600 mt-2">
			This feature is not available for {role.toLowerCase()} users.
		  </p>
		</div>
	  )
	);
  }

  return children;
}

/**
 * Specific role guards for common cases
 */
export const ManagerOnly = ({ children }) => (
  <RoleGuard allowedRoles={['service_manager', 'admin']}>{children}</RoleGuard>
);

export const AdminOnly = ({ children }) => (
  <RoleGuard allowedRoles={['admin']}>{children}</RoleGuard>
);

export const AnalystOnly = ({ children }) => (
  <RoleGuard allowedRoles={['analyst', 'admin']}>{children}</RoleGuard>
);

export const AdvisorOnly = ({ children }) => (
  <RoleGuard allowedRoles={['advisor', 'admin']}>{children}</RoleGuard>
);

export const NotAdvisor = ({ children }) => (
  <RoleGuard allowedRoles={['service_manager', 'admin', 'analyst']}>
	{children}
  </RoleGuard>
);
