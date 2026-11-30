import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Plus,
  LogOut,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { companyRegistrationApi } from '../api/companyRegistration.api';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/features/auth/authSlice';

export const CompanyDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const draft = companyRegistrationApi.getDraft();

  const handleLogout = () => {
    dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#0A0D14] text-zinc-100 flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 border-b border-[#1E2638] bg-[#10141D] px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold font-mono">
            N
          </div>
          <span className="font-bold text-white text-base">Nexora</span>
          <span className="text-zinc-600">/</span>
          <span className="text-xs text-zinc-400 font-mono">
            {draft.companyInfo.legalBusinessName || 'Company Workspace'}
          </span>
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Approved Enterprise
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right text-xs">
            <p className="text-white font-medium">
              {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Recruiter Admin'}
            </p>
            <p className="text-zinc-500 text-[11px] font-mono">{user?.email}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleLogout}
            className="border-[#283244] text-zinc-300 hover:bg-[#1A2230] text-xs px-3 py-1.5 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-8 max-w-7xl mx-auto w-full space-y-8">
        {/* Welcome Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-[#121722] border border-[#232D3F]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-white">
              Welcome to Nexora Talent Exchange, {user?.firstName || 'Admin'}
            </h1>
            <p className="text-xs text-zinc-400">
              Your organization account is fully verified. You can now post high-impact engineering roles and access top-tier talent.
            </p>
          </div>
          <Button className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs px-5 py-2.5 rounded-lg flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>Post New Requisition</span>
          </Button>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-[#121721] border border-[#212936] space-y-2">
            <span className="text-xs text-zinc-400 font-medium">Active Requisitions</span>
            <p className="text-2xl font-bold text-white">0</p>
            <span className="text-[11px] text-zinc-500 font-mono">0 filled this month</span>
          </div>
          <div className="p-5 rounded-xl bg-[#121721] border border-[#212936] space-y-2">
            <span className="text-xs text-zinc-400 font-medium">Matched Candidates</span>
            <p className="text-2xl font-bold text-[#00D2FF]">0</p>
            <span className="text-[11px] text-emerald-400 font-mono">AI Matching Ready</span>
          </div>
          <div className="p-5 rounded-xl bg-[#121721] border border-[#212936] space-y-2">
            <span className="text-xs text-zinc-400 font-medium">Interview Pipeline</span>
            <p className="text-2xl font-bold text-white">0</p>
            <span className="text-[11px] text-zinc-500 font-mono">0 scheduled today</span>
          </div>
          <div className="p-5 rounded-xl bg-[#121721] border border-[#212936] space-y-2">
            <span className="text-xs text-zinc-400 font-medium">Compliance Standing</span>
            <p className="text-2xl font-bold text-emerald-400">Verified</p>
            <span className="text-[11px] text-zinc-400 font-mono">Enterprise Level Tier 1</span>
          </div>
        </div>

        {/* Placeholder Requisitions State */}
        <div className="p-12 rounded-2xl bg-[#121721]/50 border border-dashed border-[#232D3F] flex flex-col items-center justify-center text-center space-y-3">
          <Briefcase className="w-10 h-10 text-zinc-600" />
          <h3 className="text-sm font-semibold text-zinc-200">No active job requisitions yet</h3>
          <p className="text-xs text-zinc-500 max-w-sm">
            Create your first job posting to trigger Nexora's AI matching telemetry across verified Staff, Principal, and Founding Engineers.
          </p>
          <Button className="mt-2 bg-[#1A2333] hover:bg-[#232F45] text-zinc-200 text-xs px-4 py-2 rounded-lg">
            Create First Requisition
          </Button>
        </div>
      </main>
    </div>
  );
};
