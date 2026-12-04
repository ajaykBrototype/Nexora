import React from 'react';
import { Globe, PauseCircle, Trash2, X } from 'lucide-react';

export type JobActionType = 'PUBLISH' | 'PAUSE' | 'DELETE';

interface JobActionModalProps {
  isOpen: boolean;
  action: JobActionType | null;
  jobTitle: string;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export const JobActionModal: React.FC<JobActionModalProps> = ({
  isOpen,
  action,
  jobTitle,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}) => {
  if (!isOpen || !action) return null;

  const config = {
    PUBLISH: {
      title: 'Publish Job Requisition',
      description: `Are you sure you want to publish "${jobTitle}"? It will become visible to candidates for applications.`,
      confirmLabel: 'Publish Job',
      icon: Globe,
      iconClass: 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/25',
      buttonClass: 'bg-[#10B981] hover:bg-emerald-400 text-[#0A0D14]',
    },
    PAUSE: {
      title: 'Pause Job Requisition',
      description: `Pausing "${jobTitle}" will temporarily stop new candidate applications while preserving existing records.`,
      confirmLabel: 'Pause Job',
      icon: PauseCircle,
      iconClass: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
      buttonClass: 'bg-amber-500 hover:bg-amber-400 text-[#0A0D14]',
    },
    DELETE: {
      title: 'Delete Job Requisition',
      description: `Are you sure you want to delete "${jobTitle}"? This action cannot be undone.`,
      confirmLabel: 'Delete Job',
      icon: Trash2,
      iconClass: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
      buttonClass: 'bg-rose-600 hover:bg-rose-500 text-white',
    },
  }[action];

  const Icon = config.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-[#1B222D] border border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl border ${config.iconClass}`}>
              <Icon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-white">{config.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">{config.description}</p>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void onConfirm()}
              disabled={isSubmitting}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 ${config.buttonClass}`}
            >
              {isSubmitting ? 'Processing...' : config.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
