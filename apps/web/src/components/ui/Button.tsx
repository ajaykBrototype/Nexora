import React from 'react';
import { cn } from '@/utils/cn';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      ...props
    },
    ref,
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-all duration-200 select-none disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b0f17]';

    const variants = {
      primary:
        'bg-[#00F5A0] text-[#052e16] hover:bg-[#00df90] active:scale-[0.99] font-semibold shadow-glow-emerald focus:ring-[#00F5A0]/50',
      secondary:
        'bg-[#192233] text-slate-100 hover:bg-[#202b40] border border-[#2b374e] active:scale-[0.99] focus:ring-slate-400',
      outline:
        'bg-transparent border border-[#1f293d] text-slate-200 hover:bg-[#111726] hover:border-slate-600 focus:ring-slate-400',
      ghost:
        'bg-transparent text-slate-300 hover:text-white hover:bg-white/5 focus:ring-slate-400',
    };

    const sizes = {
      sm: 'text-xs px-3 py-1.5 rounded-lg gap-1.5',
      md: 'text-sm px-4 py-2.5 rounded-xl gap-2 h-11',
      lg: 'text-base px-5 py-3.5 rounded-xl gap-2.5 h-13',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-current" />
        ) : (
          leftIcon
        )}
        <span>{children}</span>
        {!isLoading && rightIcon}
      </button>
    );
  },
);

Button.displayName = 'Button';
