import React from 'react';
import { AuthHeroPanel } from './AuthHeroPanel';

export interface AuthLayoutProps {
  children: React.ReactNode;
  variant?: 'login' | 'register' | 'verify' | 'recovery';
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  children,
  variant = 'register',
}) => {
  return (
    <div className="h-screen w-screen bg-[#0b0f17] flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden">
      {/* Centered Main Container - fits neatly on 100% of standard desktop viewports */}
      <div className="w-full max-w-[1440px] h-[calc(100vh-1.5rem)] sm:h-[calc(100vh-2.5rem)] max-h-[880px] rounded-2xl sm:rounded-3xl bg-[#0e1422] border border-[#1f293d]/60 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 backdrop-blur-xl relative">
        {/* Left Side: Hero Telemetry Showcase (Hidden on mobile/tablet, 7 cols on desktop) */}
        <div className="hidden lg:block lg:col-span-7 bg-[#0b0f17]/90 border-r border-[#1f293d]/60 relative h-full overflow-hidden">
          <AuthHeroPanel variant={variant} />
        </div>

        {/* Right Side: Interactive Authentication Form Panel (12 cols mobile, 5 cols desktop) */}
        <div className="col-span-12 lg:col-span-5 flex flex-col justify-center items-center px-4 py-3 sm:px-8 sm:py-6 lg:px-8 lg:py-6 bg-[#111726]/90 relative h-full overflow-y-auto lg:overflow-hidden">
          <div className="w-full max-w-[400px] my-auto">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
