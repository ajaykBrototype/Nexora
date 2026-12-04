import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { jobsApi } from '../services/jobsApi';
import type { JobRecord, ListJobsParams } from '../types/job.types';

export function useJobs(initialParams: ListJobsParams = { page: 1, limit: 10, sortBy: 'newest' }) {
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: initialParams.page || 1,
    limit: initialParams.limit || 10,
    totalPages: 1,
  });
  const [params, setParams] = useState<ListJobsParams>(initialParams);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = useCallback(async (overrideParams?: ListJobsParams) => {
    const query = overrideParams ?? params;
    setIsLoading(true);
    setError(null);
    try {
      const res = await jobsApi.listJobs(query);
      setJobs(res.data || []);
      setPagination(
        res.pagination || {
          total: res.data?.length || 0,
          page: query.page || 1,
          limit: query.limit || 10,
          totalPages: 1,
        },
      );
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const msg = (err.response?.data as { message?: string | string[] } | undefined)?.message;
        setError(
          Array.isArray(msg)
            ? msg.join(', ')
            : msg || 'Failed to load jobs from Job Service.',
        );
      } else {
        setError('Unable to connect to Job Service.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [params]);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  const updateParams = (patch: Partial<ListJobsParams>) => {
    setParams((prev) => ({
      ...prev,
      ...patch,
      page: patch.page !== undefined ? patch.page : 1,
    }));
  };

  return {
    jobs,
    pagination,
    params,
    isLoading,
    error,
    updateParams,
    refresh: () => fetchJobs(),
  };
}
