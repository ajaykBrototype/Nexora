import React from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  ShieldCheck,
  Users,
  BarChart3,
  ArrowRight,
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { useAppSelector } from '@/store/hooks';

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAppSelector((state) => state.auth);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-mono font-semibold text-blue-700">
              <ShieldCheck className="w-3 h-3 text-blue-600" />
              SUPER ADMIN GOVERNANCE CONSOLE
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {user?.firstName || 'Super Administrator'}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Institutional oversight and compliance enclaves are active. You have full root authority to audit pending organization applications, inspect uploaded regulatory artifacts, and issue cryptographic verified badges.
            </p>
          </div>

          <Link
            to="/admin/verification"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-500/20 transition-all shrink-0"
          >
            <span>Open Verification Queue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Action Modules */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            to="/admin/verification"
            className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-md transition-all group space-y-3"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                Organization Verification
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Review submitted legal documentation, analyze CIN/GSTIN identifiers, and approve or reject company onboarding requests.
              </p>
            </div>
            <div className="pt-2 flex items-center gap-1.5 text-xs font-semibold text-blue-600">
              <span>Review pending applications</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3 opacity-70">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">User Management</h3>
                <span className="text-[9px] font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                  Enclave Ready
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Centralized registry of candidate accounts, enterprise recruiters, and administrative permissions.
              </p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3 opacity-70">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Platform Analytics</h3>
                <span className="text-[9px] font-semibold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                  Enclave Ready
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                System telemetry, AI matching accuracy metrics, and recruitment conversion funnel insights.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
