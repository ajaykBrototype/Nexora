import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutUser } from '@/features/auth/authSlice';
import { authApi } from '@/features/auth/api/auth.api';
import {
  User,
  LogOut,
  ChevronDown,
  Sparkles,
  ArrowRight,
  Menu,
  X,
  Building2,
} from 'lucide-react';
import { getPostAuthRedirect } from '@/features/auth/utils/authNavigation';
import { AccountType } from '@/features/auth/types/auth.types';

export const LandingNavbar: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on logout
    } finally {
      dispatch(logoutUser());
      setDropdownOpen(false);
      navigate('/');
    }
  };

  const displayName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
    : 'Profile';

  const userInitials = user
    ? `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U'
    : 'U';

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#1f293d]/80 bg-[#0b0f17]/85 backdrop-blur-md transition-all">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#00F5A0] to-[#00D2FF] p-[1.5px] flex items-center justify-center shadow-glow-emerald group-hover:scale-105 transition-transform">
            <div className="w-full h-full bg-[#0b0f17] rounded-[7px] flex items-center justify-center">
              <span className="font-extrabold text-[#00F5A0] text-sm tracking-tighter">N</span>
            </div>
          </div>
          <span className="text-base font-bold tracking-tight text-white flex items-center">
            Nexora <span className="text-[#00F5A0] ml-1.5 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#00F5A0]/10 border border-[#00F5A0]/20">.os</span>
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        {isAuthenticated && user?.accountType === AccountType.CANDIDATE ? (
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-300">
            <Link to="/" className="hover:text-[#00F5A0] transition-colors">
              Home
            </Link>
            <Link
              to="/candidate/dashboard"
              className="hover:text-[#00F5A0] transition-colors"
            >
              Dashboard
            </Link>
          </nav>
        ) : (
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-300">
            <a
              href="#explore-roles"
              className="hover:text-[#00F5A0] transition-colors"
            >
              Explore Roles
            </a>
            <a
              href="#categories"
              className="hover:text-[#00F5A0] transition-colors"
            >
              Categories
            </a>
            <a
              href="#companies"
              className="hover:text-[#00F5A0] transition-colors"
            >
              Companies
            </a>
            <a
              href="#ai-copilot"
              className="hover:text-[#00F5A0] transition-colors flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#00F5A0]" />
              <span>AI Match</span>
              <span className="bg-[#00F5A0]/10 border border-[#00F5A0]/30 text-[#00F5A0] text-[9px] font-mono px-1 py-0.2 rounded">
                v2.0
              </span>
            </a>
          </nav>
        )}

        {/* Auth CTA or Profile Pill */}
        <div className="hidden sm:flex items-center gap-3">
          {isAuthenticated ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#111726] border border-[#1f293d] hover:border-[#00F5A0]/50 text-slate-200 transition-all focus:outline-none"
              >
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#00F5A0] to-[#00D2FF] text-[#0b0f17] font-bold text-xs flex items-center justify-center">
                  {userInitials}
                </div>
                <span className="text-xs font-semibold max-w-[120px] truncate text-slate-200">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {/* Profile Dropdown */}
              {dropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-xl bg-[#111726] border border-[#1f293d] shadow-2xl py-2 z-50 animate-fadeIn"
                  onMouseLeave={() => setDropdownOpen(false)}
                >
                  <div className="px-3.5 py-2 border-b border-[#1f293d] mb-1">
                    <p className="text-[10px] uppercase font-mono tracking-wider text-slate-500">
                      Signed in as
                    </p>
                    <p className="text-xs font-bold text-white truncate">{user?.email}</p>
                    <p className="text-[10px] text-[#00F5A0] font-mono mt-0.5 capitalize">
                      {user?.accountType || 'Candidate'}
                    </p>
                  </div>

                  <div className="px-1.5">
                    {user?.accountType === AccountType.COMPANY && (
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false);
                          navigate(getPostAuthRedirect(user));
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#00D2FF] hover:bg-[#00D2FF]/10 rounded-lg text-left transition-colors mb-1 font-medium"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Company Workspace →</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800/60 rounded-lg text-left transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Account Settings</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg text-left transition-colors mt-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-1.5 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0b0f17] bg-[#00F5A0] hover:bg-[#00df90] px-4 py-2 rounded-xl transition-all shadow-glow-emerald"
              >
                <span>Get Started</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 text-slate-400 hover:text-white focus:outline-none"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#1f293d] bg-[#0b0f17] px-4 py-4 space-y-3">
          <a
            href="#explore-roles"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-xs font-medium text-slate-300 hover:text-[#00F5A0]"
          >
            Explore Roles
          </a>
          <a
            href="#categories"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-xs font-medium text-slate-300 hover:text-[#00F5A0]"
          >
            Categories
          </a>
          <a
            href="#companies"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-xs font-medium text-slate-300 hover:text-[#00F5A0]"
          >
            Companies
          </a>
          <a
            href="#ai-copilot"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-xs font-medium text-slate-300 hover:text-[#00F5A0]"
          >
            AI Copilot
          </a>

          <div className="pt-2 border-t border-[#1f293d]">
            {isAuthenticated ? (
              <div className="space-y-2">
                <div className="text-xs text-slate-400 font-mono">{user?.email}</div>
                <button
                  onClick={handleLogout}
                  className="w-full text-left text-xs font-semibold text-rose-400"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  to="/login"
                  className="w-full text-center text-xs font-semibold text-slate-200 py-2 rounded-lg bg-[#111726] border border-[#1f293d]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="w-full text-center text-xs font-semibold text-[#0b0f17] bg-[#00F5A0] py-2 rounded-lg font-bold"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
