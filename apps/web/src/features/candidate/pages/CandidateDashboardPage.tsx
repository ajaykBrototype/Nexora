import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Briefcase,
  Clock,
  DollarSign,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Bookmark,
} from 'lucide-react';
import { CandidateLayout } from '../components/CandidateLayout';
import { jobsApi } from '@/features/jobs/services/jobsApi';
import type { JobCategory, JobRecord } from '@/features/jobs/types/job.types';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchSavedJobs, toggleSaveJob } from '../savedJobsSlice';

export const CandidateDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const dispatch = useAppDispatch();
  const { savedJobIds, togglingIds } = useAppSelector((state) => state.savedJobs);
  const [searchParams] = useSearchParams();
  const [successMessage, setSuccessMessage] = useState<string | null>(
    () => (routerLocation.state as { successMessage?: string } | null)?.successMessage ?? null,
  );

  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [categoryId, setCategoryId] = useState(() => searchParams.get('categoryId') || '');
  const [employmentType, setEmploymentType] = useState(
    () => searchParams.get('employmentType') || '',
  );
  const [workMode, setWorkMode] = useState(() => searchParams.get('workMode') || '');
  const [experienceLevel, setExperienceLevel] = useState(
    () => searchParams.get('experienceLevel') || '',
  );
  const [location, setLocation] = useState(() => searchParams.get('location') || '');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    jobsApi
      .listCategories()
      .then((cats) => {
        if (!cancelled) setCategories(cats);
      })
      .catch(() => {
        // Categories optional
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchPublicJobs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await jobsApi.listPublicJobs({
        page,
        limit: 10,
        search,
        categoryId,
        employmentType,
        workMode,
        experienceLevel,
        location,
        sortBy,
      });
      setJobs(res.data || []);
      setPagination(
        res.pagination || { total: res.data?.length || 0, page, limit: 10, totalPages: 1 },
      );
    } catch {
      setError('Unable to load published jobs. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [
    page,
    search,
    categoryId,
    employmentType,
    workMode,
    experienceLevel,
    location,
    sortBy,
  ]);

  useEffect(() => {
    void fetchPublicJobs();
  }, [fetchPublicJobs]);

  const formatSalary = (job: JobRecord): string | null => {
    if (!job.isSalaryVisible) return null;
    if (job.minSalary == null && job.maxSalary == null) return null;
    const currency = job.currency || 'INR';
    const min = job.minSalary != null ? job.minSalary.toLocaleString() : '0';
    const max = job.maxSalary != null ? job.maxSalary.toLocaleString() : '—';
    const period = job.salaryPeriod ? `/${job.salaryPeriod.toLowerCase()}` : '';
    return `${currency} ${min} - ${max}${period}`;
  };

  useEffect(() => {
    void dispatch(fetchSavedJobs());
  }, [dispatch]);

  return (
    <CandidateLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Find Jobs
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Explore verified, open engineering and technology roles on Nexora.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchPublicJobs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B222D] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Search & Filters */}
        {successMessage && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="text-xs text-emerald-400 hover:text-emerald-200"
            >
              Dismiss
            </button>
          </div>
        )}
        <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by job title or keywords..."
                className="w-full pl-9 pr-3 py-2 bg-[#10141D] border border-slate-800 focus:border-[#10B981] rounded-xl text-xs text-white placeholder:text-slate-500 outline-none"
              />
            </div>

            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by city..."
                className="w-full pl-9 pr-3 py-2 bg-[#10141D] border border-slate-800 focus:border-[#10B981] rounded-xl text-xs text-white placeholder:text-slate-500 outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-[#10141D] border border-slate-800 rounded-xl text-xs text-slate-200 outline-none"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={employmentType}
              onChange={(e) => {
                setEmploymentType(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-[#10141D] border border-slate-800 rounded-xl text-xs text-slate-200 outline-none"
            >
              <option value="">All Employment Types</option>
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="FREELANCE">Freelance</option>
            </select>

            <select
              value={workMode}
              onChange={(e) => {
                setWorkMode(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-[#10141D] border border-slate-800 rounded-xl text-xs text-slate-200 outline-none"
            >
              <option value="">All Work Modes</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">Onsite</option>
            </select>

            <select
              value={experienceLevel}
              onChange={(e) => {
                setExperienceLevel(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-[#10141D] border border-slate-800 rounded-xl text-xs text-slate-200 outline-none"
            >
              <option value="">All Experience Levels</option>
              <option value="ENTRY">Entry</option>
              <option value="MID">Mid</option>
              <option value="SENIOR">Senior</option>
              <option value="LEAD">Lead</option>
              <option value="EXECUTIVE">Executive</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSortBy((prev) => (prev === 'oldest' ? 'newest' : 'oldest'));
                setPage(1);
              }}
              className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-[#10141D] border border-slate-800 hover:border-slate-700 rounded-xl text-xs font-medium text-slate-200"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#10B981]" />
              <span>{sortBy === 'oldest' ? 'Oldest First' : 'Newest First'}</span>
            </button>
          </div>
        </div>

        {/* Job Cards */}
        {isLoading ? (
          <div className="p-16 rounded-2xl bg-[#1B222D] border border-slate-800/80 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs font-mono">
            <RefreshCw className="w-5 h-5 animate-spin text-[#10B981]" />
            <span>Loading published jobs...</span>
          </div>
        ) : error ? (
          <div className="p-12 rounded-2xl bg-[#1B222D] border border-rose-500/20 text-center space-y-3">
            <AlertTriangle className="w-7 h-7 text-rose-400 mx-auto" />
            <p className="text-sm font-semibold text-white">{error}</p>
            <button
              type="button"
              onClick={() => void fetchPublicJobs()}
              className="px-4 py-2 rounded-xl bg-[#10141D] border border-slate-700 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-14 rounded-2xl bg-[#1B222D] border border-slate-800/80 text-center space-y-2">
            <Briefcase className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-semibold text-white">
              No jobs available right now. Check back soon.
            </p>
            <p className="text-xs text-slate-400">
              Try adjusting your search or filter criteria.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {jobs.map((job) => {
              const salary = formatSalary(job);
              const requiredSkills = (job.skills || []).filter(
                (s) => s.requirementType === 'REQUIRED',
              );

  const handleToggleBookmark = async (
    e: React.MouseEvent,
    jobId: string,
    title: string,
  ) => {
    e.stopPropagation();
    if (togglingIds[jobId]) return;
    const isCurrentlySaved = savedJobIds.includes(jobId);
    const result = await dispatch(toggleSaveJob({ jobId, isCurrentlySaved }));
    if (toggleSaveJob.fulfilled.match(result)) {
      setSuccessMessage(
        result.payload.saved
          ? `Saved "${title}" to your Saved Jobs.`
          : `Removed "${title}" from your Saved Jobs.`,
      );
    }
  };

  return (
                <div
                  key={job.id}
                  onClick={() => navigate(`/candidate/jobs/${job.id}`)}
                  className="p-5 rounded-2xl bg-[#1B222D] border border-slate-800/80 hover:border-[#10B981]/50 transition-all cursor-pointer space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-white hover:text-[#10B981] transition-colors">
                        {job.title}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {job.category?.name || 'General'}
                        {job.department ? ` • ${job.department}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-[#10B981]/15 text-[#10B981] text-[10px] font-mono font-semibold">
                        {job.workMode}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#10141D] border border-slate-800 text-slate-300 text-[10px] font-mono">
                        {job.employmentType.replace(/_/g, ' ')}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#10141D] border border-slate-800 text-slate-300 text-[10px] font-mono">
                        {job.experienceLevel}
                      </span>
                      <button
                        type="button"
                        disabled={Boolean(togglingIds[job.id])}
                        onClick={(e) => void handleToggleBookmark(e, job.id, job.title)}
                        title={
                          savedJobIds.includes(job.id)
                            ? 'Remove saved job'
                            : 'Save job'
                        }
                        aria-label={
                          savedJobIds.includes(job.id)
                            ? 'Remove saved job'
                            : 'Save job'
                        }
                        className={`p-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                          savedJobIds.includes(job.id)
                            ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                            : 'bg-[#10141D] border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                        }`}
                      >
                        <Bookmark
                          className={`w-4 h-4 ${
                            savedJobIds.includes(job.id) ? 'fill-current' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 line-clamp-2">{job.summary}</p>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      {job.locations?.map((l) => l.city).join(', ') || 'Location flexible'}
                    </span>

                    {salary && (
                      <span className="inline-flex items-center gap-1 text-[#10B981] font-mono">
                        <DollarSign className="w-3.5 h-3.5" />
                        {salary}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      Posted {new Date(job.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {requiredSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {requiredSkills.slice(0, 6).map((s, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-0.5 rounded-lg bg-[#10141D] border border-slate-800 text-[11px] text-slate-300"
                        >
                          {s.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!isLoading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#1B222D] border border-slate-800/80 text-xs text-slate-400">
            <span>
              Page <strong className="text-white">{pagination.page}</strong> of{' '}
              <strong className="text-white">{pagination.totalPages}</strong> (
              {pagination.total} jobs)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg bg-[#10141D] border border-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg bg-[#10141D] border border-slate-800 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </CandidateLayout>
  );
};
