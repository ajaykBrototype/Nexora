import React from 'react';
import { Search, ArrowUpDown } from 'lucide-react';
import type {
  EmploymentType,
  JobCategory,
  JobStatus,
  ListJobsParams,
} from '../types/job.types';

interface JobFiltersProps {
  params: ListJobsParams;
  categories: JobCategory[];
  onChange: (patch: Partial<ListJobsParams>) => void;
}

const STATUS_TABS: Array<{ label: string; value: JobStatus | '' }> = [
  { label: 'All Jobs', value: '' },
  { label: 'Published', value: 'PUBLISHED' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Paused', value: 'PAUSED' },
  { label: 'Closed', value: 'CLOSED' },
];

const EMPLOYMENT_OPTIONS: Array<{ label: string; value: EmploymentType | '' }> = [
  { label: 'All Types', value: '' },
  { label: 'Full Time', value: 'FULL_TIME' },
  { label: 'Part Time', value: 'PART_TIME' },
  { label: 'Contract', value: 'CONTRACT' },
  { label: 'Internship', value: 'INTERNSHIP' },
  { label: 'Freelance', value: 'FREELANCE' },
];

export const JobFilters: React.FC<JobFiltersProps> = ({
  params,
  categories,
  onChange,
}) => {
  return (
    <div className="p-4 rounded-2xl bg-[#1B222D] border border-slate-800/80 space-y-4">
      {/* Status Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => {
          const active = (params.status || '') === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => onChange({ status: tab.value })}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#10B981] text-[#0A0D14]'
                  : 'bg-[#10141D] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search & Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={params.search || ''}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Search by job title..."
            className="w-full pl-9 pr-3 py-2 bg-[#10141D] border border-slate-800 focus:border-[#10B981] rounded-xl text-xs text-white placeholder:text-slate-500 outline-none"
          />
        </div>

        <select
          value={params.categoryId || ''}
          onChange={(e) => onChange({ categoryId: e.target.value || undefined })}
          className="px-3 py-2 bg-[#10141D] border border-slate-800 focus:border-[#10B981] rounded-xl text-xs text-slate-200 outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={params.employmentType || ''}
          onChange={(e) =>
            onChange({ employmentType: (e.target.value as EmploymentType | '') || '' })
          }
          className="px-3 py-2 bg-[#10141D] border border-slate-800 focus:border-[#10B981] rounded-xl text-xs text-slate-200 outline-none"
        >
          {EMPLOYMENT_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            onChange({ sortBy: params.sortBy === 'oldest' ? 'newest' : 'oldest' })
          }
          className="inline-flex items-center justify-center gap-2 px-3 py-2 bg-[#10141D] border border-slate-800 hover:border-slate-700 rounded-xl text-xs font-medium text-slate-200 transition-colors"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Sort: {params.sortBy === 'oldest' ? 'Oldest First' : 'Newest First'}</span>
        </button>
      </div>
    </div>
  );
};
