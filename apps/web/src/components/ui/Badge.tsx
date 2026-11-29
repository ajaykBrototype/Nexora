import React from 'react';
import { cn } from '@/utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'emerald' | 'cyan' | 'neutral';
  withDot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'emerald',
  withDot = true,
  ...props
}) => {
  const variants = {
    emerald: 'bg-[#00F5A0]/10 text-[#00F5A0] border-[#00F5A0]/30',
    cyan: 'bg-[#00D2FF]/10 text-[#00D2FF] border-[#00D2FF]/30',
    neutral: 'bg-slate-800/60 text-slate-300 border-slate-700',
  };

  const dotColors = {
    emerald: 'bg-[#00F5A0] shadow-[0_0_8px_#00F5A0]',
    cyan: 'bg-[#00D2FF] shadow-[0_0_8px_#00D2FF]',
    neutral: 'bg-slate-400',
  };

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase border',
        variants[variant],
        className,
      )}
      {...props}
    >
      {withDot && <span className={cn('w-1.5 h-1.5 rounded-full', dotColors[variant])} />}
      <span>{children}</span>
    </div>
  );
};
