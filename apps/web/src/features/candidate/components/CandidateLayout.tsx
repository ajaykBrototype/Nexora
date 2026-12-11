import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Bookmark,
  FileText,
  Calendar,
  MessageSquare,
  Sparkles,
  FileCheck,
  User,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  Home,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/features/auth/authSlice';
import { authApi } from '@/features/auth/api/auth.api';

interface CandidateLayoutProps {
  children: React.ReactNode;
}

const CANDIDATE_NAV_ITEMS = [
  { label: 'Find Jobs', path: '/candidate/dashboard', icon: Briefcase, implemented: true },
  { label: 'Saved Jobs', path: '/candidate/saved-jobs', icon: Bookmark, implemented: true },
  { label: 'My Applications', path: '/candidate/applications', icon: FileText, implemented: true },
  { label: 'Interviews', path: '#interviews', icon: Calendar, implemented: false },
  { label: 'Messages', path: '#messages', icon: MessageSquare, implemented: false },
  { label: 'AI Assistant', path: '#ai', icon: Sparkles, implemented: false },
  { label: 'My Resume', path: '#resume', icon: FileCheck, implemented: false },
  { label: 'My Profile', path: '/candidate/profile', icon: User, implemented: true },
  { label: 'Notifications', path: '#notifications', icon: Bell, implemented: false },
  { label: 'Settings', path: '#settings', icon: Settings, implemented: false },
];

export const CandidateLayout: React.FC<CandidateLayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [mobileOpen, setMobileOpen] = useState(false);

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

  return (
    <div className="min-h-screen bg-[#10141D] text-slate-100 flex">
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#171D27] border-r border-slate-800/80 flex flex-col transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-800/80 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#10B981] text-[#0A0D14] flex items-center justify-center font-extrabold text-sm">
              N
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white leading-none">
                Nexora <span className="text-[#10B981] font-mono text-[10px]">.os</span>
              </span>
              <span className="text-[10px] text-slate-400 mt-1">Candidate Portal</span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {CANDIDATE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.implemented &&
              (location.pathname === item.path ||
                (item.path === '/candidate/dashboard' &&
                  location.pathname.startsWith('/candidate/jobs/')));

            return item.implemented ? (
              <Link
                key={item.label}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#10B981] text-[#0A0D14] font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-[#1B222D]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            ) : (
              <div
                key={item.label}
                title="Coming Soon"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-slate-500 cursor-not-allowed"
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-500">
                  Soon
                </span>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-[#1B222D]"
          >
            <Home className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <div className="p-2.5 rounded-xl bg-[#10141D] border border-slate-800/80 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] flex items-center justify-center text-xs font-bold shrink-0">
              {user?.firstName?.[0]?.toUpperCase() || 'C'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Candidate'}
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
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-mono text-slate-400">
              Nexora Candidate Discovery
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <Link to="/" className="text-slate-300 hover:text-white font-medium">
              Home
            </Link>
            <Link
              to="/candidate/dashboard"
              className="text-[#10B981] font-semibold"
            >
              Dashboard
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
