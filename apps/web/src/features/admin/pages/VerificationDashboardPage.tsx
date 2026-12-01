import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  FileCheck,
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { AdminReviewModal, type ReviewActionType } from '../components/AdminReviewModal';
import { AdminOrganizationDrawer } from '../components/AdminOrganizationDrawer';
import { adminOrganizationApi } from '../api/admin-organization.api';
import type {
  AdminOrganizationListItem,
  AdminOrganizationStats,
  AdminOrganizationDetails,
} from '../types/admin-organization.types';

export const VerificationDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<AdminOrganizationStats | null>(null);
  const [organizations, setOrganizations] = useState<AdminOrganizationListItem[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });

  // Filters & State
  const [selectedStatus, setSelectedStatus] = useState<string>('PENDING_REVIEW');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Drawer & Modal State
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedOrgDetails, setSelectedOrgDetails] =
    useState<AdminOrganizationDetails | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeModalAction, setActiveModalAction] =
    useState<ReviewActionType>('APPROVE');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [isStartingReview, setIsStartingReview] = useState(false);

  // Success Notification banner
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      setIsStatsLoading(true);
      const data = await adminOrganizationApi.getStats();
      setStats(data);
    } catch {
      // Ignore stats error to not block UI
    } finally {
      setIsStatsLoading(false);
    }
  }, []);

  const fetchOrganizations = useCallback(
    async (pageNumber = 1) => {
      try {
        setIsLoading(true);
        setError(null);
        const res = await adminOrganizationApi.listOrganizations({
          page: pageNumber,
          limit: 10,
          status: selectedStatus || undefined,
          search: searchQuery || undefined,
        });
        setOrganizations(res.data);
        setMeta(res.meta);
      } catch (err: unknown) {
        if (err && typeof err === 'object' && 'response' in err) {
          const axiosErr = err as { response?: { data?: { message?: string } } };
          setError(axiosErr.response?.data?.message || 'Failed to fetch organizations.');
        } else {
          setError('Could not connect to Organization Service.');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [selectedStatus, searchQuery],
  );

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchOrganizations(1);
  }, [fetchOrganizations]);

  const handleSelectOrg = async (id: string) => {
    try {
      setSelectedOrgId(id);
      setIsDrawerOpen(true);
      const details = await adminOrganizationApi.getOrganizationDetails(id);
      setSelectedOrgDetails(details);
    } catch {
      alert('Could not load organization details');
    }
  };

  const handleStartReview = async () => {
    if (!selectedOrgId) return;
    try {
      setIsStartingReview(true);
      await adminOrganizationApi.startReview(selectedOrgId);
      setSuccessBanner('Review process initiated. Status updated to UNDER_REVIEW.');
      // Refresh current details & table
      const updated = await adminOrganizationApi.getOrganizationDetails(selectedOrgId);
      setSelectedOrgDetails(updated);
      fetchOrganizations(meta.page);
      fetchStats();
    } catch (err: unknown) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      alert(message || 'Failed to start review');
    } finally {
      setIsStartingReview(false);
    }
  };

  const handleActionClick = (action: ReviewActionType) => {
    setActiveModalAction(action);
    setIsModalOpen(true);
  };

  const handleModalConfirm = async ({ reasonOrComments }: { reasonOrComments?: string }) => {
    if (!selectedOrgId) return;

    try {
      setIsSubmittingAction(true);
      if (activeModalAction === 'APPROVE') {
        await adminOrganizationApi.approveOrganization(selectedOrgId);
        setSuccessBanner('Organization successfully approved and verified!');
      } else if (activeModalAction === 'REJECT') {
        await adminOrganizationApi.rejectOrganization(selectedOrgId, reasonOrComments || '');
        setSuccessBanner('Organization registration rejected.');
      } else if (activeModalAction === 'REQUEST_RESUBMISSION') {
        await adminOrganizationApi.requestResubmission(
          selectedOrgId,
          reasonOrComments || '',
        );
        setSuccessBanner('Resubmission request dispatched to company administrator.');
      }

      setIsModalOpen(false);

      // Refresh list, stats, and drawer details
      fetchOrganizations(meta.page);
      fetchStats();
      const updated = await adminOrganizationApi.getOrganizationDetails(selectedOrgId);
      setSelectedOrgDetails(updated);
    } catch (err: unknown) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string } | undefined)?.message
        : undefined;
      alert(message || 'Action failed to execute');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Page Title & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Organization Verification
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-mono text-[11px] font-semibold">
                Super Admin Enclave
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Audit corporate registrations, verify jurisdiction credentials, and grant verified employer status.
            </p>
          </div>

          <button
            onClick={() => {
              fetchStats();
              fetchOrganizations(meta.page);
            }}
            className="inline-flex items-center gap-2 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shadow-xs transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Queue</span>
          </button>
        </div>

        {/* Success Alert */}
        {successBanner && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium">{successBanner}</span>
            </div>
            <button
              onClick={() => setSuccessBanner(null)}
              className="text-emerald-700 hover:text-emerald-900 text-xs font-bold px-2 py-1"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Summary Statistics Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs font-medium uppercase tracking-wider">Total Enrolled</span>
              <Building2 className="w-4 h-4 text-slate-500" />
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {isStatsLoading ? '—' : stats?.total ?? 0}
            </p>
            <p className="text-[11px] text-slate-400 font-medium">All registered entities</p>
          </div>

          {/* Card 2: Pending Review */}
          <div className="p-5 rounded-2xl bg-white border border-amber-200/80 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-amber-600">
              <span className="text-xs font-medium uppercase tracking-wider">Pending Review</span>
              <Clock className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold text-amber-700">
              {isStatsLoading ? '—' : (stats?.pendingReview ?? 0) + (stats?.underReview ?? 0)}
            </p>
            <p className="text-[11px] text-amber-600/80 font-medium">
              {stats?.underReview ?? 0} currently under active review
            </p>
          </div>

          {/* Card 3: Approved */}
          <div className="p-5 rounded-2xl bg-white border border-emerald-200/80 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-emerald-600">
              <span className="text-xs font-medium uppercase tracking-wider">Approved</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold text-emerald-700">
              {isStatsLoading ? '—' : stats?.approved ?? 0}
            </p>
            <p className="text-[11px] text-emerald-600/80 font-medium">Verified employer status</p>
          </div>

          {/* Card 4: Rejected / Action Req */}
          <div className="p-5 rounded-2xl bg-white border border-rose-200/80 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-rose-600">
              <span className="text-xs font-medium uppercase tracking-wider">Rejected</span>
              <XCircle className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold text-rose-700">
              {isStatsLoading ? '—' : stats?.rejected ?? 0}
            </p>
            <p className="text-[11px] text-rose-600/80 font-medium">
              {stats?.resubmissionRequired ?? 0} resubmission requested
            </p>
          </div>
        </div>

        {/* Filter Bar & Search */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            {[
              { label: 'Pending Review', value: 'PENDING_REVIEW' },
              { label: 'Under Review', value: 'UNDER_REVIEW' },
              { label: 'Approved', value: 'APPROVED' },
              { label: 'Resubmission', value: 'RESUBMISSION_REQUIRED' },
              { label: 'Rejected', value: 'REJECTED' },
              { label: 'All Statuses', value: '' },
            ].map((tab) => (
              <button
                key={tab.value}
                onClick={() => setSelectedStatus(tab.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedStatus === tab.value
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by legal name, CIN, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-500 rounded-xl text-xs outline-none transition-all placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Organizations Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-400 text-xs font-mono gap-3">
              <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
              <span>Querying verified organization registry...</span>
            </div>
          ) : error ? (
            <div className="py-16 text-center text-xs space-y-2">
              <AlertTriangle className="w-6 h-6 text-rose-500 mx-auto" />
              <p className="text-slate-700 font-semibold">{error}</p>
              <button
                onClick={() => fetchOrganizations(meta.page)}
                className="text-blue-600 hover:underline font-medium"
              >
                Try Again
              </button>
            </div>
          ) : organizations.length === 0 ? (
            <div className="py-20 text-center text-xs text-slate-400 space-y-2">
              <FileCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-medium text-slate-600">No organizations found</p>
              <p className="text-[11px]">No records match the selected filter criteria.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[10px]">
                    <th className="py-3.5 px-4 sm:px-6">Organization Name</th>
                    <th className="py-3.5 px-4">Entity & Jurisdiction</th>
                    <th className="py-3.5 px-4">Documents</th>
                    <th className="py-3.5 px-4">Submission Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {organizations.map((org) => (
                    <tr
                      key={org.id}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                      onClick={() => handleSelectOrg(org.id)}
                    >
                      {/* Name */}
                      <td className="py-4 px-4 sm:px-6">
                        <div className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {org.displayName || org.legalName || 'Unnamed Entity'}
                        </div>
                        {org.displayName && org.legalName && (
                          <div className="text-[11px] text-slate-400 truncate max-w-xs">
                            Legal: {org.legalName}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {org.id.slice(0, 8)}...
                        </div>
                      </td>

                      {/* Entity / Jurisdiction */}
                      <td className="py-4 px-4">
                        <div className="font-medium text-slate-800">
                          {org.entityType ? org.entityType.replace(/_/g, ' ') : '—'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {org.countryCode ? `Country: ${org.countryCode}` : '—'}
                        </div>
                        {org.registrationNumber && (
                          <div className="text-[10px] font-mono text-slate-500">
                            Reg: {org.registrationNumber}
                          </div>
                        )}
                      </td>

                      {/* Document count */}
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px] font-semibold">
                          {org.documentCount} files
                        </span>
                      </td>

                      {/* Submission Date */}
                      <td className="py-4 px-4 font-mono text-slate-600 text-[11px]">
                        {new Date(org.updatedAt).toLocaleDateString()}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4">
                        {org.status === 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> APPROVED
                          </span>
                        )}
                        {org.status === 'PENDING_REVIEW' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3" /> PENDING
                          </span>
                        )}
                        {org.status === 'UNDER_REVIEW' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            <ShieldCheck className="w-3 h-3" /> REVIEWING
                          </span>
                        )}
                        {org.status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="w-3 h-3" /> REJECTED
                          </span>
                        )}
                        {org.status === 'RESUBMISSION_REQUIRED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
                            <AlertTriangle className="w-3 h-3" /> RESUBMISSION
                          </span>
                        )}
                        {org.status === 'DRAFT' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                            DRAFT
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-4 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectOrg(org.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-600" />
                          <span>Audit</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {!isLoading && meta.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing {(meta.page - 1) * meta.limit + 1} to{' '}
                {Math.min(meta.page * meta.limit, meta.total)} of {meta.total} entities
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchOrganizations(meta.page - 1)}
                  disabled={meta.page <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono font-medium text-slate-700">
                  {meta.page} / {meta.totalPages}
                </span>
                <button
                  onClick={() => fetchOrganizations(meta.page + 1)}
                  disabled={meta.page >= meta.totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Details Side-Drawer */}
      <AdminOrganizationDrawer
        organization={selectedOrgDetails}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onActionClick={handleActionClick}
        onStartReview={handleStartReview}
        isStartingReview={isStartingReview}
      />

      {/* Action Decision Modal */}
      <AdminReviewModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        organizationName={
          selectedOrgDetails?.displayName ||
          selectedOrgDetails?.legalName ||
          'the Organization'
        }
        actionType={activeModalAction}
        onConfirm={handleModalConfirm}
        isSubmitting={isSubmittingAction}
      />
    </AdminLayout>
  );
};
