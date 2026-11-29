import React from 'react';
import { cn } from '@/utils/cn';
import { AccountType } from '../types/auth.types';
import { Briefcase, UserCheck } from 'lucide-react';

export interface RoleSelectorProps {
  value: AccountType;
  onChange: (value: AccountType) => void;
}

export const RoleSelector: React.FC<RoleSelectorProps> = ({ value, onChange }) => {
  return (
    <div className="grid grid-cols-2 gap-3 w-full">
      {/* Candidate Card */}
      <button
        type="button"
        onClick={() => onChange(AccountType.CANDIDATE)}
        className={cn(
          'relative p-3.5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between group',
          value === AccountType.CANDIDATE
            ? 'bg-[#131d2e] border-[#00F5A0]/60 ring-1 ring-[#00F5A0]/30 shadow-glow-emerald/30'
            : 'bg-[#0d121f] border-[#1f293d] hover:border-slate-600',
        )}
      >
        <div className="flex items-center justify-between w-full mb-2">
          <div
            className={cn(
              'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
              value === AccountType.CANDIDATE
                ? 'bg-[#00F5A0]/20 text-[#00F5A0]'
                : 'bg-slate-800 text-slate-400 group-hover:text-slate-200',
            )}
          >
            <UserCheck className="w-4 h-4" />
          </div>

          {value === AccountType.CANDIDATE && (
            <span className="text-[10px] font-semibold text-[#00F5A0] bg-[#00F5A0]/10 border border-[#00F5A0]/20 px-2 py-0.5 rounded-full">
              Active
            </span>
          )}
        </div>

        <div>
          <div className="text-sm font-semibold text-white">Candidate</div>
          <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
            Staff+ engineering, AI/ML, and tech leads
          </div>
        </div>
      </button>

      {/* Hiring Partner / Company Card */}
      <button
        type="button"
        onClick={() => onChange(AccountType.COMPANY)}
        className={cn(
          'relative p-3.5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between group',
          value === AccountType.COMPANY
            ? 'bg-[#131d2e] border-[#00F5A0]/60 ring-1 ring-[#00F5A0]/30 shadow-glow-emerald/30'
            : 'bg-[#0d121f] border-[#1f293d] hover:border-slate-600',
        )}
      >
        <div className="flex items-center justify-between w-full mb-2">
          <div
            className={cn(
              'w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
              value === AccountType.COMPANY
                ? 'bg-[#00F5A0]/20 text-[#00F5A0]'
                : 'bg-slate-800 text-slate-400 group-hover:text-slate-200',
            )}
          >
            <Briefcase className="w-4 h-4" />
          </div>

          {value === AccountType.COMPANY && (
            <span className="text-[10px] font-semibold text-[#00F5A0] bg-[#00F5A0]/10 border border-[#00F5A0]/20 px-2 py-0.5 rounded-full">
              Active
            </span>
          )}
        </div>

        <div>
          <div className="text-sm font-semibold text-white">Hiring Partner</div>
          <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
            Founders, VP Eng & Talent Leads
          </div>
        </div>
      </button>
    </div>
  );
};
