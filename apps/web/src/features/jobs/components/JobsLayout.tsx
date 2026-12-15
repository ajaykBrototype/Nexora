import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  Plus,
  LogOut,
  Building2,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/features/auth/authSlice';
import { authApi } from '@/features/auth/api/auth.api';
import { apiClient } from '@/services/api/axios';

interface JobsLayoutProps {
  children: React.ReactNode;
}

export const JobsLayout: React.FC<JobsLayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [orgRole, setOrgRole] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .get<{ membership?: { role?: string } }>('/organizations/me')
      .then((res) => {
        if (active) setOrgRole(res.data?.membership?.role ?? null);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Proceed with local logout
    } finally {
      dispatch(logoutUser());
      navigate('/login', { replace: true });
    }
  };

  const isRecruiter = orgRole === 'RECRUITER';

  const navItems = isRecruiter
    ? [
        {
          label: 'Assigned Jobs',
          path: '/company/applications',
          icon: Briefcase,
        },
      ]
    : [
        {
          label: 'Dashboard',
          path: '/company/dashboard',
          icon: LayoutDashboard,
        },
        {
          label: 'Jobs Management',
          path: '/company/jobs',
          icon: Briefcase,
        },
        {
          label: 'Applications',
          path: '/company/applications',
          icon: Users,
        },
        {
          label: 'Team Management',
          path: '/company/team',
          icon: Building2,
        },
      ];

  return (
    <div className="min-h-screen bg-[#10141D] text-slate-100 flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#171D27] border-r border-slate-800/80 flex-col fixed top-0 bottom-0 left-0 z-40">
        <div className="h-16 px-4 border-b border-slate-800/80 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#10B981] text-[#0A0D14] flex items-center justify-center font-extrabold text-sm">
            N
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold text-white leading-none">
              Nexora <span className="text-[#10B981] font-mono text-[10px]">.os</span>
            </span>
            <span className="text-[10px] text-slate-400 mt-1">Recruiter Workspace</span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/company/jobs'
                ? location.pathname.startsWith('/company/jobs')
                : item.path === '/company/applications'
                  ? location.pathname.startsWith('/company/applications')
                  : item.path === '/company/team'
                    ? location.pathname.startsWith('/company/team')
                    : location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#10B981] text-[#0A0D14] font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-[#1B222D]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80">
          <div className="p-2.5 rounded-xl bg-[#10141D] border border-slate-800/80 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {user?.firstName || 'Recruiter'}
              </p>
              <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="h-16 bg-[#10141D]/95 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3 lg:hidden">
            <Link to="/company/dashboard" className="text-xs text-slate-300 hover:text-white">
              Dashboard
            </Link>
            <span className="text-slate-600">/</span>
            <Link to="/company/jobs" className="text-xs text-[#10B981] font-semibold">
              Jobs
            </Link>
          </div>
          <div className="hidden lg:block text-xs text-slate-400 font-mono">
            Nexora Enterprise Recruitment
          </div>

          <button
            type="button"
            onClick={() => navigate('/company/jobs/create')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0A0D14] font-semibold text-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post a Job</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
