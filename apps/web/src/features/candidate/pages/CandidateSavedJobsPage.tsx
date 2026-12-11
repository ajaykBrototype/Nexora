import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Calendar,
  DollarSign,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { CandidateLayout } from '../components/CandidateLayout';
import { apiClient } from '@/services/api/axios';
import { jobsApi } from '@/features/jobs/services/jobsApi';
import type { JobRecord } from '@/features/jobs/types/job.types';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchSavedJobs, toggleSaveJob } from '../savedJobsSlice';

interface SavedJobItem {
  jobId: string;
  job: JobRecord | null;
  companyName?: string;
}

export const CandidateSavedJobsPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { savedJobIds, loading: sliceLoading, togglingIds } = useAppSelector(
    (state) => state.savedJobs,
  );

  const [items, setItems] = useState<SavedJobItem[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSavedJobDetails = useCallback(async (ids: string[]) => {
    if (ids.length === 0) {
      setItems([]);
      setLoadingDetails(false);
      return;
    }

    setLoadingDetails(true);
    setError(null);
    try {
      const results = await Promise.all(
        ids.map(async (id) => {
          try {
            const job = await jobsApi.getPublicJobById(id);
            return { jobId: id, job };
          } catch {
            return { jobId: id, job: null };
          }
        }),
      );
      const validJobs = results
        .map((r) => r.job)
        .filter((j): j is JobRecord => j !== null);

      const orgIds = Array.from(
        new Set(
          validJobs
            .map((j) => j.organizationId)
            .filter((id): id is string => Boolean(id)),
        ),
      );
      const orgEntries = await Promise.all(
        orgIds.map(async (orgId) => {
          try {
            const res = await apiClient.get<{ name?: string }>(
              `/organizations/public/${orgId}`,
            );
            return [orgId, res.data?.name ?? ''] as const;
          } catch {
            return [orgId, ''] as const;
          }
        }),
      );
      const orgMap = new Map(orgEntries);

      setItems(
        results.map(({ jobId, job }) => ({
          jobId,
          job,
          companyName:
            job?.organizationId
              ? orgMap.get(job.organizationId) || undefined
              : undefined,
        })),
      );
    } catch {
      setError('Failed to load saved job details.');
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    void dispatch(fetchSavedJobs());
  }, [dispatch]);

  useEffect(() => {
    void loadSavedJobDetails(savedJobIds);
  }, [savedJobIds, loadSavedJobDetails]);

  const handleRemove = async (jobId: string, title: string) => {
    if (togglingIds[jobId]) return;
    setNotice(null);
    const result = await dispatch(
      toggleSaveJob({ jobId, isCurrentlySaved: true }),
    );
    if (toggleSaveJob.fulfilled.match(result)) {
      setNotice(`Removed "${title}" from saved jobs.`);
    } else {
      setError('Failed to remove saved job.');
    }
  };

  const isLoading = sliceLoading || loadingDetails;

  return (
    <CandidateLayout>
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Saved Jobs</h1>
            <p className="text-sm text-slate-400">
              Jobs you have bookmarked to review and apply to later.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void dispatch(fetchSavedJobs())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {notice && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300">
            {notice}
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
            Loading saved jobs...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl bg-[#1B222D] border border-slate-800/80 p-10 text-center space-y-3">
            <Bookmark className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              You have no saved jobs yet.
            </p>
            <Link
              to="/candidate/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold"
            >
              <Briefcase className="w-3.5 h-3.5" />
              Find Jobs
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map(({ jobId, job, companyName }) => {
              const isToggling = Boolean(togglingIds[jobId]);

              if (!job) {
                return (
                  <div
                    key={jobId}
                    className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-200">
                        This job is no longer available
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        Job ID: {jobId}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => void handleRemove(jobId, 'unavailable job')}
                      title="Remove saved job"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-[#10B981] disabled:opacity-50 self-start sm:self-auto"
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                      Remove
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={job.id}
                  className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col md:flex-row md:items-start md:justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div>
                      <h2 className="text-base font-bold text-white">{job.title}</h2>
                      {companyName && (
                        <p className="text-xs font-medium text-slate-300">
                          {companyName}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      {job.category?.name && <span>{job.category.name}</span>}
                      <span>{job.employmentType.replace(/_/g, ' ')}</span>
                      <span>{job.workMode.replace(/_/g, ' ')}</span>
                      {job.locations && job.locations.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          {job.locations.map((l) => l.city).join(', ')}
                        </span>
                      )}
                      {job.isSalaryVisible &&
                        (job.minSalary !== null || job.maxSalary !== null) && (
                          <span className="inline-flex items-center gap-1">
                            <DollarSign className="w-3.5 h-3.5 text-slate-500" />
                            {job.currency} {job.minSalary ?? 0} – {job.maxSalary ?? '—'}
                          </span>
                        )}
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        Posted {new Date(job.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => void handleRemove(job.id, job.title)}
                      title="Remove saved job"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#10141D] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-[#10B981] disabled:opacity-50"
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/candidate/jobs/${job.id}`)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0A0D14] text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View Job
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </CandidateLayout>
  );
};
