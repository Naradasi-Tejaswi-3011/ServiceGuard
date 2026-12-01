import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Building2, Settings, BarChart3, AlertCircle, ArrowRight } from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useApi from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatNumber } from '../utils/formatters';

/**
 * OverviewAdmin - ADMIN Dashboard
 * Focus: Business health, user management, system settings, all dealerships
 * Authority: "What's the health of the entire operation?"
 */
export default function OverviewAdmin() {
  const navigate = useNavigate();
  const { data: overview, loading } = useApi(() => analyticsService.getOverview(), []);

  const kpis = overview?.kpis || overview || {};
  const totalCustomers = kpis.totalCustomers ?? 0;
  const totalDealerships = kpis.dealershipCount;
  const atRiskCustomers = kpis.atRiskCustomers ?? 0;

  if (loading) return <LoadingSpinner message="Loading admin dashboard..." />;

  return (
	<div className="space-y-8">
	  {/* Admin Header */}
	  <div className="text-center">
		<h1 className="text-4xl font-bold text-slate-900 mb-2">
		  Admin Control Panel
		</h1>
		<p className="text-lg text-slate-600">
		  Oversee all dealerships, manage team, monitor system health
		</p>
	  </div>

	  {/* 4 System-Level KPIs */}
	  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
		{/* KPI 1: Total Dealerships */}
		<div className="bg-white rounded-xl border border-purple-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">DEALERSHIPS</h3>
			  <div className="text-3xl font-bold text-purple-600">
				{totalDealerships == null ? '—' : formatNumber(totalDealerships)}
			  </div>
			  <p className="text-xs text-slate-500 mt-1">Locations managed</p>
			</div>
			<Building2 className="w-6 h-6 text-purple-400" />
		  </div>
		</div>

		{/* KPI 2: Total Customers */}
		<div className="bg-white rounded-xl border border-blue-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">TOTAL CUSTOMERS</h3>
			  <div className="text-3xl font-bold text-blue-600">{formatNumber(totalCustomers)}</div>
			  <p className="text-xs text-slate-500 mt-1">Across all locations</p>
			</div>
			<Users className="w-6 h-6 text-blue-400" />
		  </div>
		</div>

		{/* KPI 3: Users in System */}
		<div className="bg-white rounded-xl border border-green-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">TEAM MEMBERS</h3>
			  <div className="text-3xl font-bold text-green-600">
				{kpis.userCount == null ? '—' : formatNumber(kpis.userCount)}
			  </div>
			  <p className="text-xs text-slate-500 mt-1">Active users</p>
			</div>
			<Users className="w-6 h-6 text-green-400" />
		  </div>
		</div>

		{/* KPI 4: At-Risk Aggregate */}
		<div className="bg-red-50 rounded-xl border border-red-200 p-5 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-xs font-semibold text-slate-500 mb-2">AT-RISK (ALL)</h3>
			  <div className="text-3xl font-bold text-red-600">{formatNumber(atRiskCustomers)}</div>
			  <p className="text-xs text-slate-500 mt-1">Across all dealerships</p>
			</div>
			<AlertCircle className="w-6 h-6 text-red-400" />
		  </div>
		</div>
	  </div>

	  {/* Admin Action Grid */}
	  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
		{/* User Access and Governance */}
		<div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<Settings className="w-6 h-6 text-blue-600" />
			<h3 className="text-lg font-semibold text-slate-900">User Access & Governance</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			Create team accounts, review operational settings, and inspect audit history and the data dictionary.
		  </p>
		  <button
			onClick={() => navigate('/settings')}
			className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>Manage User Access</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* System Settings */}
		<div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<Settings className="w-6 h-6 text-purple-600" />
			<h3 className="text-lg font-semibold text-slate-900">System Settings</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			Configure supported offer-cost and consent-governance settings.
		  </p>
		  <button
			onClick={() => navigate('/settings')}
			className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>System Config</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* View All Dealerships */}
		<div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-xl border border-indigo-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<Building2 className="w-6 h-6 text-indigo-600" />
			<h3 className="text-lg font-semibold text-slate-900">Dealership Network</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
		  Review customer records and risk priorities across the dealerships available to your account.
		  </p>
		  <button
			onClick={() => navigate('/retention')}
			className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>View All Locations</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* Analytics & Reporting */}
		<div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<BarChart3 className="w-6 h-6 text-green-600" />
			<h3 className="text-lg font-semibold text-slate-900">Analytics & Reports</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
		  View platform analytics, recorded audit events, model diagnostics, and simulated recovery estimates.
		  </p>
		  <button
			onClick={() => navigate('/recovery')}
			className="w-full px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>View Analytics</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* Audit Log */}
		<div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl border border-orange-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<AlertCircle className="w-6 h-6 text-orange-600" />
			<h3 className="text-lg font-semibold text-slate-900">Audit Logs</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			Review recent recorded system actions, including approvals, model runs, and suppressions.
		  </p>
		  <button
			onClick={() => navigate('/settings')}
			className="w-full px-4 py-2 bg-orange-600 text-white rounded-lg font-semibold hover:bg-orange-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>View Audit Trail</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>

		{/* Data Management */}
		<div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl border border-red-200 p-6">
		  <div className="flex items-center gap-3 mb-4">
			<AlertCircle className="w-6 h-6 text-red-600" />
			<h3 className="text-lg font-semibold text-slate-900">Data Management</h3>
		  </div>
		  <p className="text-sm text-slate-700 mb-4">
			Regenerate or clear sample operational records. These controls do not manage backups or production data.
		  </p>
		  <button
			onClick={() => navigate('/settings')}
			className="w-full px-4 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
		  >
			<span>Data (Caution!)</span>
			<ArrowRight className="w-4 h-4" />
		  </button>
		</div>
	  </div>

	  {/* Info Box */}
	  <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 flex gap-3">
		<AlertCircle className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
		<div>
		  <p className="text-sm font-semibold text-indigo-900">👤 Admin View</p>
		  <p className="text-xs text-indigo-800 mt-1">
			You can review dealership operations, configure supported settings, inspect audit history, and manage sample records.
			Customer outreach still follows consent checks and manager approval.
		  </p>
		</div>
	  </div>
	</div>
  );
}
