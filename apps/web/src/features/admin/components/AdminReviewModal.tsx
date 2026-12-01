import React, { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export type ReviewActionType = 'APPROVE' | 'REJECT' | 'REQUEST_RESUBMISSION';

interface AdminReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  organizationName: string;
  actionType: ReviewActionType;
  onConfirm: (payload: { reasonOrComments?: string }) => Promise<void>;
  isSubmitting: boolean;
}

export const AdminReviewModal: React.FC<AdminReviewModalProps> = ({
  isOpen,
  onClose,
  organizationName,
  actionType,
  onConfirm,
  isSubmitting,
}) => {
  const [textValue, setTextValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (actionType !== 'APPROVE' && !textValue.trim()) {
      setError(
        actionType === 'REJECT'
          ? 'Please provide a valid rejection reason.'
          : 'Please provide detailed comments on missing or required documents.',
      );
      return;
    }

    setError(null);
    await onConfirm({ reasonOrComments: textValue.trim() });
  };

  const getModalConfig = () => {
    switch (actionType) {
      case 'APPROVE':
        return {
          title: 'Approve Organization Verification',
          icon: <CheckCircle2 className="w-6 h-6 text-emerald-600" />,
          iconBg: 'bg-emerald-50 border-emerald-100',
          confirmBtnVariant: 'primary' as const,
          confirmBtnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
          confirmText: 'Approve & Issue Credentials',
          description: `You are about to approve ${organizationName}. This will transition the organization to APPROVED status and grant full company privileges.`,
        };
      case 'REJECT':
        return {
          title: 'Reject Organization Registration',
          icon: <XCircle className="w-6 h-6 text-rose-600" />,
          iconBg: 'bg-rose-50 border-rose-100',
          confirmBtnVariant: 'outline' as const,
          confirmBtnClass: 'bg-rose-600 hover:bg-rose-700 text-white border-0',
          confirmText: 'Confirm Rejection',
          description: `Rejecting ${organizationName} will mark its registration as REJECTED. Please provide an explicit reason explaining why verification failed.`,
        };
      case 'REQUEST_RESUBMISSION':
        return {
          title: 'Request Information / Resubmission',
          icon: <AlertTriangle className="w-6 h-6 text-amber-600" />,
          iconBg: 'bg-amber-50 border-amber-100',
          confirmBtnVariant: 'outline' as const,
          confirmBtnClass: 'bg-amber-600 hover:bg-amber-700 text-white border-0',
          confirmText: 'Request Resubmission',
          description: `Requesting resubmission from ${organizationName} will change its status to RESUBMISSION_REQUIRED and allow the company owner to update their profile and replace invalid files.`,
        };
    }
  };

  const config = getModalConfig();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl border ${config.iconBg}`}>
              {config.icon}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{config.title}</h3>
              <p className="text-xs text-slate-500 truncate max-w-xs">{organizationName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">{config.description}</p>

          {actionType !== 'APPROVE' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">
                {actionType === 'REJECT' ? 'Rejection Reason *' : 'Instructions & Missing Items *'}
              </label>
              <textarea
                value={textValue}
                onChange={(e) => {
                  setTextValue(e.target.value);
                  if (error) setError(null);
                }}
                rows={4}
                placeholder={
                  actionType === 'REJECT'
                    ? 'Enter the official reason for rejecting this organization...'
                    : 'List the specific documents, credentials or corrections required from the applicant...'
                }
                className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
              />
              {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={isSubmitting}
              className={`text-xs ${config.confirmBtnClass}`}
            >
              {config.confirmText}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
