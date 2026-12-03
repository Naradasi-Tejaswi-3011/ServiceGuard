import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { useAuth } from './hooks/useAuth';
import Layout from './components/Layout';
import LoadingSpinner from './components/LoadingSpinner';
import { RoleGuard } from './components/RoleGuard';
import RolePermissionsGuide from './components/RolePermissionsGuide';

const LoginPage = lazy(() => import('./pages/LoginPage'));

// Role-specific Overview pages
const OverviewManager = lazy(() => import('./pages/OverviewManager'));
const OverviewAdmin = lazy(() => import('./pages/OverviewAdmin'));
const OverviewAdvisor = lazy(() => import('./pages/OverviewAdvisor'));
const OverviewAnalyst = lazy(() => import('./pages/OverviewAnalyst'));

const RetentionCommandCenter = lazy(() => import('./pages/RetentionCommandCenter'));
const Customer360Page = lazy(() => import('./pages/Customer360Page'));
const CampaignStudioPage = lazy(() => import('./pages/CampaignStudioPage'));
const RecoveryDashboardPage = lazy(() => import('./pages/RecoveryDashboardPage'));
const ModelDataPage = lazy(() => import('./pages/ModelDataPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const PitchDemoPage = lazy(() => import('./pages/PitchDemoPage'));
const MomentEnginePage = lazy(() => import('./pages/MomentEnginePage'));
const ROLE_OVERVIEWS = {
  admin: OverviewAdmin,
  service_manager: OverviewManager,
  advisor: OverviewAdvisor,
  analyst: OverviewAnalyst,
};

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner message="Verifying ServiceGuard session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Layout>{children}</Layout>;
}

/**
 * RoleAwareOverview - Dispatcher component that renders role-specific overview
 */
function RoleAwareOverview() {
  const { role } = useAuth();
  const Overview = ROLE_OVERVIEWS[role];

  if (!Overview) {
    return <div className="p-6 text-red-600">Error: No role found</div>;
  }

  return (
    <div className="space-y-6">
      <Overview />
      <RolePermissionsGuide />
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/demo"
        element={
          <ProtectedRoute>
            <PitchDemoPage />
          </ProtectedRoute>
        }
      />

      {/* Role-aware Overview Dashboard */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <RoleAwareOverview />
          </ProtectedRoute>
        }
      />

      {/* Customer Queue - accessible to Manager, Admin, Advisor */}
      <Route
        path="/retention"
        element={
          <ProtectedRoute>
            <RoleGuard allowedRoles={['service_manager', 'admin', 'advisor']}>
              <RetentionCommandCenter />
            </RoleGuard>
          </ProtectedRoute>
        }
      />

      {/* Individual Customer - accessible to Manager, Admin, Advisor */}
      <Route
        path="/customers/:id"
        element={
          <ProtectedRoute>
            <RoleGuard allowedRoles={['service_manager', 'admin', 'advisor']}>
              <Customer360Page />
            </RoleGuard>
          </ProtectedRoute>
        }
      />

      {/* Trigger Moments - Manager, Admin, Advisor */}
      <Route
        path="/moments"
        element={
          <ProtectedRoute>
            <RoleGuard allowedRoles={['service_manager', 'admin', 'advisor']}>
              <MomentEnginePage />
            </RoleGuard>
          </ProtectedRoute>
        }
      />

      {/* Campaign Studio - only Manager and Admin */}
      <Route
        path="/campaigns"
        element={
          <ProtectedRoute>
            <RoleGuard allowedRoles={['service_manager', 'admin']}>
              <CampaignStudioPage />
            </RoleGuard>
          </ProtectedRoute>
        }
      />

      {/* Recovery Dashboard - Manager, Admin, Analyst */}
      <Route
        path="/recovery"
        element={
          <ProtectedRoute>
            <RoleGuard allowedRoles={['service_manager', 'admin', 'analyst']}>
              <RecoveryDashboardPage />
            </RoleGuard>
          </ProtectedRoute>
        }
      />

      {/* Model & Data - Service Manager, Admin, and Analyst */}
      <Route
        path="/model"
        element={
          <ProtectedRoute>
            <RoleGuard allowedRoles={['service_manager', 'admin', 'analyst']}>
              <ModelDataPage />
            </RoleGuard>
          </ProtectedRoute>
        }
      />

      {/* Settings - operational administrators and analysts */}
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <RoleGuard allowedRoles={['service_manager', 'admin', 'analyst']}>
              <SettingsPage />
            </RoleGuard>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Suspense
            fallback={
              <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingSpinner message="Loading ServiceGuard..." />
              </div>
            }
          >
            <AppRoutes />
          </Suspense>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
