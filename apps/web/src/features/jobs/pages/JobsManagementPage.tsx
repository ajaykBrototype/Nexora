import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Plus, Download, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { JobsLayout } from '../components/JobsLayout';
import { JobsStats } from '../components/JobsStats';
import { JobFilters } from '../components/JobFilters';
import { JobsTable } from '../components/JobsTable';
import { JobActionModal, type JobActionType } from '../components/JobActionModal';
import { useJobs } from '../hooks/useJobs';
import { jobsApi } from '../services/jobsApi';
import type { JobCategory, JobRecord } from '../types/job.types';

export const JobsManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const { jobs, pagination, params, isLoading, error, updateParams, refresh } =
    useJobs({ page: 1, limit: 10, sortBy: 'newest' });

  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [actionJob, setActionJob] = useState<JobRecord | null>(null);
  const [actionType, setActionType] = useState<JobActionType | null>(null);
  const [isActionSubmitting, setIsActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleConfirmAction = async () => {
    if (!actionJob || !actionType) return;
    setIsActionSubmitting(true);
    setActionError(null);
    try {
      if (actionType === 'PUBLISH') {
        await jobsApi.publishJob(actionJob.id);
      } else if (actionType === 'PAUSE') {
        await jobsApi.pauseJob(actionJob.id);
      } else if (actionType === 'DELETE') {
        await jobsApi.deleteJob(actionJob.id);
      }
      setActionJob(null);
      setActionType(null);
      await refresh();
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string | string[] } | undefined)?.message
        : undefined;
      setActionError(
        Array.isArray(msg) ? msg.join(', ') : msg || 'Failed to perform job action.',
      );
    } finally {
      setIsActionSubmitting(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    jobsApi
      .listCategories()
      .then((cats) => {
        if (!cancelled) setCategories(cats);
      })
      .catch(() => {
        // Categories endpoint optional; keep empty list gracefully
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleExportCsv = () => {
    if (jobs.length === 0) return;

    const headers = [
      'ID',
      'Title',
      'Department',
      'Employment Type',
      'Work Mode',
      'Experience Level',
      'Locations',
      'Status',
      'Created At',
    ];

    const rows = jobs.map((job) => [
      job.id,
      `"${(job.title || '').replace(/"/g, '""')}"`,
      `"${(job.department || '').replace(/"/g, '""')}"`,
      job.employmentType,
      job.workMode,
      job.experienceLevel,
      `"${(job.locations || []).map((l) => l.city).join('; ')}"`,
      job.status,
      job.createdAt,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `nexora-jobs-page-${pagination.page}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <JobsLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono text-slate-400">
              Company / <span className="text-[#10B981]">Jobs Management</span>
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5">
              Jobs Management
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={jobs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/company/jobs/create')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-[#0A0D14] font-semibold text-xs transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Job</span>
            </button>
          </div>
        </div>

        {/* Statistics */}
        <JobsStats
          jobs={jobs}
          totalCount={pagination.total}
          isLoading={isLoading}
        />

        {/* Filters */}
        <JobFilters
          params={params}
          categories={categories}
          onChange={updateParams}
        />

        {/* Table */}
        <JobsTable
          jobs={jobs}
          isLoading={isLoading}
          error={error}
          onRetry={() => void refresh()}
          onAction={(job, action) => {
            setActionJob(job);
            setActionType(action);
            setActionError(null);
          }}
        />

        <JobActionModal
          isOpen={Boolean(actionJob && actionType)}
          action={actionType}
          jobTitle={actionJob?.title || ''}
          isSubmitting={isActionSubmitting}
          error={actionError}
          onClose={() => {
            if (!isActionSubmitting) {
              setActionJob(null);
              setActionType(null);
              setActionError(null);
            }
          }}
          onConfirm={handleConfirmAction}
        />

        {/* Pagination */}
        {!isLoading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#1B222D] border border-slate-800/80 text-xs text-slate-400">
            <span>
              Page <strong className="text-white">{pagination.page}</strong> of{' '}
              <strong className="text-white">{pagination.totalPages}</strong> (
              {pagination.total} total)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => updateParams({ page: pagination.page - 1 })}
                className="p-1.5 rounded-lg bg-[#10141D] border border-slate-800 hover:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => updateParams({ page: pagination.page + 1 })}
                className="p-1.5 rounded-lg bg-[#10141D] border border-slate-800 hover:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </JobsLayout>
  );
};
