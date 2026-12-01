import React from 'react';
import {
  X,
  Building2,
  Globe,
  Calendar,
  MapPin,
  FileText,
  Clock,
  Eye,
  Download,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type {
  AdminOrganizationDetails,
  AdminOrganizationDocument,
} from '../types/admin-organization.types';
import { adminOrganizationApi } from '../api/admin-organization.api';
import type { ReviewActionType } from './AdminReviewModal';

interface AdminOrganizationDrawerProps {
  organization: AdminOrganizationDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onActionClick: (action: ReviewActionType) => void;
  onStartReview: () => Promise<void>;
  isStartingReview: boolean;
}

export const AdminOrganizationDrawer: React.FC<AdminOrganizationDrawerProps> = ({
  organization,
  isOpen,
  onClose,
  onActionClick,
  onStartReview,
  isStartingReview,
}) => {
  if (!isOpen || !organization) return null;

  const handleDownload = async (doc: AdminOrganizationDocument) => {
    try {
      await adminOrganizationApi.downloadDocument(
        organization.id,
        doc.id,
        doc.originalName,
      );
    } catch {
      alert('Failed to download document');
    }
  };

  const handleView = async (doc: AdminOrganizationDocument) => {
    try {
      await adminOrganizationApi.viewDocument(organization.id, doc.id);
    } catch {
      alert('Failed to preview document');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Approved
          </span>
        );
      case 'PENDING_REVIEW':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5" /> Pending Review
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <ShieldCheck className="w-3.5 h-3.5" /> Under Active Review
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" /> Rejected
          </span>
        );
      case 'RESUBMISSION_REQUIRED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200">
            <AlertTriangle className="w-3.5 h-3.5" /> Resubmission Required
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/30 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {organization.displayName || organization.legalName || 'Organization Details'}
                </h2>
                {getStatusBadge(organization.status)}
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                ID: {organization.id}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Bar (Top) */}
        <div className="px-6 py-3 bg-white border-b border-slate-100 flex items-center justify-between gap-3">
          {organization.status === 'PENDING_REVIEW' && (
            <Button
              size="sm"
              variant="outline"
              onClick={onStartReview}
              isLoading={isStartingReview}
              leftIcon={<Play className="w-3.5 h-3.5 text-blue-600" />}
              className="text-xs text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-50"
            >
              Claim & Start Review
            </Button>
          )}

          {(organization.status === 'PENDING_REVIEW' ||
            organization.status === 'UNDER_REVIEW') && (
            <div className="flex items-center gap-2 ml-auto">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onActionClick('REQUEST_RESUBMISSION')}
                leftIcon={<AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                className="text-xs text-amber-700 border-amber-200 hover:bg-amber-50"
              >
                Request Resubmission
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onActionClick('REJECT')}
                leftIcon={<XCircle className="w-3.5 h-3.5" />}
                className="text-xs text-rose-700 border-rose-200 hover:bg-rose-50"
              >
                Reject
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => onActionClick('APPROVE')}
                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white border-0"
              >
                Approve
              </Button>
            </div>
          )}
        </div>

        {/* Drawer Body Scroll */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: Corporate Identification */}
          <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" /> Corporate Identification
            </h3>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Legal Business Name</span>
                <span className="font-semibold text-slate-800">
                  {organization.legalName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Display Name / DBA</span>
                <span className="font-semibold text-slate-800">
                  {organization.displayName || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Website</span>
                {organization.website ? (
                  <a
                    href={organization.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline flex items-center gap-1 font-medium truncate"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    {organization.website}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Industry & Scale</span>
                <span className="font-semibold text-slate-800">
                  {organization.industry || '—'} ({organization.companySize || '—'})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Entity Type</span>
                <span className="font-semibold text-slate-800">
                  {organization.legalDetails?.entityType?.replace(/_/g, ' ') || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Jurisdiction</span>
                <span className="font-semibold text-slate-800">
                  {organization.legalDetails?.countryCode || '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Registration Number / CIN</span>
                <span className="font-mono font-semibold text-slate-800">
                  {organization.legalDetails?.registrationNumber ||
                    organization.legalDetails?.cin ||
                    organization.legalDetails?.llpin ||
                    '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Date of Incorporation</span>
                <span className="font-semibold text-slate-800 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {organization.legalDetails?.incorporationDate
                    ? new Date(organization.legalDetails.incorporationDate).toLocaleDateString()
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Registered Address */}
          <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600" /> Registered Physical Address
            </h3>

            {organization.legalDetails ? (
              <div className="text-xs space-y-1 text-slate-700">
                <p className="font-medium text-slate-900">
                  {organization.legalDetails.registeredAddressLine1 || '—'}
                </p>
                {organization.legalDetails.registeredAddressLine2 && (
                  <p>{organization.legalDetails.registeredAddressLine2}</p>
                )}
                <p>
                  {organization.legalDetails.city || '—'},{' '}
                  {organization.legalDetails.stateProvince || '—'}{' '}
                  <span className="font-mono font-semibold">
                    {organization.legalDetails.postalCode || ''}
                  </span>
                </p>
                <p className="text-slate-400 font-medium">
                  Country: {organization.legalDetails.countryCode}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">No legal address details provided yet.</p>
            )}
          </div>

          {/* Section 3: Uploaded Verification Documents */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" /> Verification Documents (
                {organization.documents.length})
              </h3>
            </div>

            {organization.documents.length === 0 ? (
              <p className="text-xs text-slate-400">No documents uploaded for this organization.</p>
            ) : (
              <div className="space-y-2.5">
                {organization.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 hover:bg-slate-50 flex items-center justify-between transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {doc.originalName}
                        </p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          {doc.documentType.replace(/_/g, ' ')} •{' '}
                          {(parseInt(doc.fileSize) / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-3">
                      <button
                        onClick={() => handleView(doc)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Preview document"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDownload(doc)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Download document"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 4: Review History */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" /> Review History & Audit Log
            </h3>

            {organization.reviews.length === 0 ? (
              <p className="text-xs text-slate-400">No previous reviews recorded.</p>
            ) : (
              <div className="space-y-3">
                {organization.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{rev.decision}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(rev.reviewedAt).toLocaleString()}
                      </span>
                    </div>
                    {rev.remarks && (
                      <p className="text-slate-600 text-[11px] mt-1">{rev.remarks}</p>
                    )}
                    <p className="text-[10px] text-slate-400 font-mono">
                      Reviewer: {rev.reviewerId}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
