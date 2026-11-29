import React from 'react';
import { cn } from '@/utils/cn';

export interface PasswordStrengthBarProps {
  password?: string;
}

export const PasswordStrengthBar: React.FC<PasswordStrengthBarProps> = ({ password = '' }) => {
  const calculateStrength = (pwd: string): { score: number; label: string; color: string } => {
    if (!pwd) return { score: 0, label: 'Empty', color: 'bg-slate-700' };

    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 1;
    if (/\d/.test(pwd)) score += 1;
    if (/[^a-zA-Z0-9]/.test(pwd) || pwd.length >= 12) score += 1;

    switch (score) {
      case 1:
        return { score: 1, label: 'Weak', color: 'bg-rose-500' };
      case 2:
        return { score: 2, label: 'Fair', color: 'bg-amber-500' };
      case 3:
        return { score: 3, label: 'Good', color: 'bg-[#00D2FF]' };
      case 4:
        return { score: 4, label: 'Strong', color: 'bg-[#00F5A0]' };
      default:
        return { score: 0, label: 'Weak', color: 'bg-slate-700' };
    }
  };

  const { score, label, color } = calculateStrength(password);

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">Password Requirement</span>
        <span className="text-slate-300 font-medium">
          Security Level:{' '}
          <span
            className={cn(
              'font-semibold',
              score === 4 && 'text-[#00F5A0]',
              score === 3 && 'text-[#00D2FF]',
              score === 2 && 'text-amber-400',
              score === 1 && 'text-rose-400',
            )}
          >
            {label}
          </span>
        </span>
      </div>

      {/* 4 Segmented Bars as seen in the reference screenshot */}
      <div className="grid grid-cols-4 gap-1.5 h-1">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={cn(
              'h-full rounded-full transition-all duration-300',
              step <= score ? color : 'bg-[#1f293d]',
            )}
          />
        ))}
      </div>
    </div>
  );
};
