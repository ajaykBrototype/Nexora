import React from 'react';
import { cn } from '@/utils/cn';
import { AlertCircle } from 'lucide-react';

export interface FormErrorProps {
  message?: string | null;
  className?: string;
}

export const FormError: React.FC<FormErrorProps> = ({ message, className }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={cn(
        'p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-fadeIn',
        className,
      )}
    >
      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
      <span className="leading-relaxed">{message}</span>
    </div>
  );
};
