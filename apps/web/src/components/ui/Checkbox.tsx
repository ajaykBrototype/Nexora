import React from 'react';
import { cn } from '@/utils/cn';
import { Check } from 'lucide-react';

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, id, checked, ...props }, ref) => {
    const inputId = id || (typeof label === 'string' ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <label
        htmlFor={inputId}
        className={cn(
          'inline-flex items-center gap-2.5 cursor-pointer text-xs select-none group',
          props.disabled && 'opacity-50 cursor-not-allowed',
          className,
        )}
      >
        <div className="relative flex items-center justify-center">
          <input
            id={inputId}
            ref={ref}
            type="checkbox"
            checked={checked}
            className="peer sr-only"
            {...props}
          />
          <div
            className={cn(
              'w-4 h-4 rounded border border-[#2b374e] bg-[#0d121f] transition-all duration-150 flex items-center justify-center',
              'group-hover:border-slate-500',
              'peer-checked:bg-[#00F5A0] peer-checked:border-[#00F5A0]',
              'peer-focus-visible:ring-2 peer-focus-visible:ring-[#00F5A0]/40',
            )}
          >
            <Check className="w-3 h-3 text-[#052e16] stroke-[3] opacity-0 peer-checked:opacity-100 transition-opacity" />
          </div>
        </div>
        {label && <span className="text-slate-400 group-hover:text-slate-300">{label}</span>}
      </label>
    );
  },
);

Checkbox.displayName = 'Checkbox';
