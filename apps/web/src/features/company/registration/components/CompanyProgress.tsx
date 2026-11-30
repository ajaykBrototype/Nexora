import React from 'react';
import { Check } from 'lucide-react';

interface CompanyProgressProps {
  currentStep: number;
}

const steps = [
  { step: 1, title: 'Company Information', description: 'Basic company identity' },
  { step: 2, title: 'Legal & Corporate Details', description: 'Verify legal business entity' },
  { step: 3, title: 'Verification Documents', description: 'Upload supporting proof' },
];

export const CompanyProgress: React.FC<CompanyProgressProps> = ({ currentStep }) => {
  return (
    <div className="w-full bg-[#121721] border border-[#212936] rounded-xl p-4 sm:p-5 mb-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {steps.map((s) => {
          const isCompleted = currentStep > s.step;
          const isCurrent = currentStep === s.step;

          return (
            <div
              key={s.step}
              className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                isCurrent
                  ? 'bg-[#17202F] border-[#00D2FF]/40 text-white shadow-sm shadow-[#00D2FF]/5'
                  : isCompleted
                  ? 'bg-[#151D2A]/60 border-emerald-500/30 text-zinc-300'
                  : 'bg-[#0E131C] border-[#1C2433] text-zinc-500'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 transition-colors ${
                  isCompleted
                    ? 'bg-emerald-500 text-black'
                    : isCurrent
                    ? 'bg-[#00D2FF] text-black font-bold ring-4 ring-[#00D2FF]/20'
                    : 'bg-[#1C2536] text-zinc-400'
                }`}
              >
                {isCompleted ? <Check className="w-4 h-4 stroke-[2.5]" /> : `0${s.step}`}
              </div>
              <div className="min-w-0">
                <p
                  className={`text-xs font-medium truncate ${
                    isCurrent ? 'text-white' : isCompleted ? 'text-zinc-200' : 'text-zinc-400'
                  }`}
                >
                  {s.title}
                </p>
                <p className="text-[11px] text-zinc-500 truncate">{s.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
