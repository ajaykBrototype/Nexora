import React from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      error,
      leftIcon,
      rightElement,
      hint,
      id,
      disabled,
      ...props
    },
    ref,
  ) => {
    const inputId = id || props.name;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <div className="flex items-center justify-between text-xs">
            <label
              htmlFor={inputId}
              className="font-medium text-slate-300 select-none"
            >
              {label}
            </label>
            {hint && <span className="text-slate-500">{hint}</span>}
          </div>
        )}

        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 flex items-center justify-center text-slate-400 pointer-events-none">
              {leftIcon}
            </div>
          )}

          <input
            id={inputId}
            ref={ref}
            disabled={disabled}
            className={cn(
              'w-full h-11 bg-[#0d121f] text-slate-100 text-sm rounded-xl border border-[#1f293d] transition-all duration-200 placeholder:text-slate-500',
              'focus:outline-none focus:border-[#00F5A0]/80 focus:ring-1 focus:ring-[#00F5A0]/40',
              leftIcon ? 'pl-10' : 'pl-3.5',
              rightElement ? 'pr-11' : 'pr-3.5',
              error && 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500/30',
              disabled && 'opacity-50 cursor-not-allowed bg-slate-900',
              className,
            )}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-3.5 flex items-center justify-center text-slate-400">
              {rightElement}
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs text-rose-400 flex items-center gap-1 mt-1 font-medium animate-fadeIn">
            <span>•</span>
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
