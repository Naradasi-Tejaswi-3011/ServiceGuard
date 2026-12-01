import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, MessageSquare, Lightbulb, BookOpen, AlertCircle, ArrowRight } from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useApi from '../hooks/useApi';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatNumber } from '../utils/formatters';

/**
 * OverviewAdvisor - ADVISOR Dashboard
 * Focus: Help customers, answer questions, view customer profiles
 * Empowerment: "How can I help our customers?"
 */
export default function OverviewAdvisor() {
  const navigate = useNavigate();
  const { data: overview, loading } = useApi(() => analyticsService.getOverview(), []);

  const kpis = overview?.kpis || overview || {};
  const atRiskCustomers = kpis.atRiskCustomers ?? 0;
  const totalCustomers = kpis.totalCustomers ?? 0;

  if (loading) return <LoadingSpinner message="Loading advisor dashboard..." />;

  return (
	<div className="space-y-8">
	  {/* Advisor Header */}
	  <div className="text-center">
		<h1 className="text-4xl font-bold text-slate-900 mb-2">
		  Customer Support Hub
		</h1>
		<p className="text-lg text-slate-600">
		  Help customers with service needs. Answer questions. View customer profiles.
		</p>
	  </div>

	  {/* 2 Advisor-Focused KPIs */}
	  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
		{/* Total Customers to Support */}
		<div className="bg-blue-50 rounded-xl border-2 border-blue-200 p-6 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">👥 Customers in Your Dealership</h3>
			  <div className="text-4xl font-bold text-blue-600">{formatNumber(totalCustomers)}</div>
			  <p className="text-xs text-slate-600 mt-2">Ready to help with any service questions</p>
			</div>
			<Users className="w-8 h-8 text-blue-400" />
		  </div>
		</div>

		{/* Customers Needing Support */}
		<div className="bg-purple-50 rounded-xl border-2 border-purple-200 p-6 shadow-sm">
		  <div className="flex items-start justify-between">
			<div className="flex-1">
			  <h3 className="text-sm font-semibold text-slate-600 mb-2">💬 Customers Needing Support</h3>
			  <div className="text-4xl font-bold text-purple-600">{formatNumber(atRiskCustomers)}</div>
			  <p className="text-xs text-slate-600 mt-2">Model-flagged for review; verify history, consent, and context.</p>
			</div>
			<MessageSquare className="w-8 h-8 text-purple-400" />
		  </div>
		</div>
	  </div>

	  {/* Main CTA - Search & Help */}
	  <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-8 text-white shadow-lg border-l-4 border-blue-900">
		<h2 className="text-3xl font-bold mb-2">Help a Customer</h2>
		<p className="text-blue-100 mb-6 text-base max-w-lg">
		  Search for any customer to see their profile, service history, and how you can help with their next service visit.
		</p>
		<button
		  onClick={() => navigate('/retention')}
		  className="inline-flex items-center gap-3 px-8 py-3 rounded-lg font-semibold text-blue-700 bg-white hover:bg-blue-50 transition-colors shadow-md"
		>
		  <span>Search Customer Profiles</span>
		  <ArrowRight className="w-5 h-5" />
		</button>
	  </div>

	  {/* Your Tasks */}
	  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
		<div className="p-5 rounded-lg border-2 border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-left transition-all">
		  <div className="text-2xl mb-2">🔍</div>
		  <div className="font-semibold text-slate-900">Search by Phone/Name</div>
		  <div className="text-xs text-slate-500 mt-1">Find any customer quickly</div>
		</div>

		<div className="p-5 rounded-lg border-2 border-slate-200 hover:border-green-400 hover:bg-green-50 text-left transition-all">
		  <div className="text-2xl mb-2">📋</div>
		  <div className="font-semibold text-slate-900">View Service History</div>
		  <div className="text-xs text-slate-500 mt-1">Know their last service & vehicle</div>
		</div>

		<div className="p-5 rounded-lg border-2 border-slate-200 hover:border-purple-400 hover:bg-purple-50 text-left transition-all">
		  <div className="text-2xl mb-2">💡</div>
		  <div className="font-semibold text-slate-900">See Recommendations</div>
		  <div className="text-xs text-slate-500 mt-1">Best services to suggest</div>
		</div>
	  </div>

	  {/* Common Advisor Tasks */}
	  <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-l-4 border-green-600 rounded-lg p-6">
		<div className="flex items-center gap-3 mb-4">
		  <Lightbulb className="w-6 h-6 text-green-600" />
		  <h3 className="font-semibold text-slate-900 text-lg">How to Help Customers</h3>
		</div>
		<div className="space-y-3 text-sm">
		  <div className="flex gap-3">
			<span className="text-2xl">1️⃣</span>
			<div>
			  <p className="font-semibold text-slate-900">Search for the customer</p>
			  <p className="text-slate-600">Use their phone number or name</p>
			</div>
		  </div>
		  <div className="flex gap-3">
			<span className="text-2xl">2️⃣</span>
			<div>
			  <p className="font-semibold text-slate-900">Review their profile</p>
			  <p className="text-slate-600">See vehicle, last service, and service history</p>
			</div>
		  </div>
		  <div className="flex gap-3">
			<span className="text-2xl">3️⃣</span>
			<div>
			  <p className="font-semibold text-slate-900">Check recommendations</p>
			  <p className="text-slate-600">Offer the service they need most</p>
			</div>
		  </div>
		  <div className="flex gap-3">
			<span className="text-2xl">4️⃣</span>
			<div>
			  <p className="font-semibold text-slate-900">Help with booking</p>
			  <p className="text-slate-600">Complete their service appointment</p>
			</div>
		  </div>
		</div>
	  </div>

	  {/* Customer Support Shortcuts */}
	  <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-xl border border-indigo-200 p-6">
		<div className="flex items-center gap-3 mb-4">
		  <BookOpen className="w-6 h-6 text-indigo-600" />
		  <h3 className="text-lg font-semibold text-slate-900">Customer Support</h3>
		</div>
		<p className="text-sm text-slate-700 mb-4">
		  Find a customer profile, review service history, and prepare for their next appointment.
		</p>
		<button
		  type="button"
		  onClick={() => navigate('/retention')}
		  className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors text-sm"
		>
		  Search Customer Records
		</button>
	  </div>

	  {/* Info Box */}
	  <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex gap-3">
		<AlertCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
		<div>
		  <p className="text-sm font-semibold text-green-900">👤 Advisor View</p>
		  <p className="text-xs text-green-800 mt-1">
			You are a customer support specialist. You can search and view customer profiles, service history, and intelligent recommendations.
			You help customers book services and answer their questions. You cannot create campaigns or manage system settings.
		  </p>
		</div>
	  </div>
	</div>
  );
}
