import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { savedJobsApi } from './api/savedJobs.api';

interface SavedJobsState {
  savedJobIds: string[];
  loading: boolean;
  initialized: boolean;
  togglingIds: Record<string, boolean>;
  error: string | null;
}

const initialState: SavedJobsState = {
  savedJobIds: [],
  loading: false,
  initialized: false,
  togglingIds: {},
  error: null,
};

export const fetchSavedJobs = createAsyncThunk(
  'savedJobs/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const records = await savedJobsApi.listSavedJobs();
      return records.map((r) => r.jobId);
    } catch {
      return rejectWithValue('Failed to load saved jobs');
    }
  },
);

export const toggleSaveJob = createAsyncThunk(
  'savedJobs/toggle',
  async (
    { jobId, isCurrentlySaved }: { jobId: string; isCurrentlySaved: boolean },
    { rejectWithValue },
  ) => {
    try {
      if (isCurrentlySaved) {
        await savedJobsApi.removeSavedJob(jobId);
        return { jobId, saved: false };
      } else {
        await savedJobsApi.saveJob(jobId);
        return { jobId, saved: true };
      }
    } catch {
      return rejectWithValue(
        isCurrentlySaved
          ? 'Failed to remove saved job'
          : 'Failed to save job',
      );
    }
  },
);

const savedJobsSlice = createSlice({
  name: 'savedJobs',
  initialState,
  reducers: {
    clearSavedJobs: (state) => {
      state.savedJobIds = [];
      state.initialized = false;
      state.togglingIds = {};
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSavedJobs.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSavedJobs.fulfilled, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.savedJobIds = Array.from(new Set(action.payload));
      })
      .addCase(fetchSavedJobs.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Failed to load saved jobs';
      })
      .addCase(toggleSaveJob.pending, (state, action) => {
        state.togglingIds[action.meta.arg.jobId] = true;
        state.error = null;
      })
      .addCase(toggleSaveJob.fulfilled, (state, action) => {
        const { jobId, saved } = action.payload;
        delete state.togglingIds[jobId];
        if (saved) {
          if (!state.savedJobIds.includes(jobId)) {
            state.savedJobIds.unshift(jobId);
          }
        } else {
          state.savedJobIds = state.savedJobIds.filter((id) => id !== jobId);
        }
      })
      .addCase(toggleSaveJob.rejected, (state, action) => {
        delete state.togglingIds[action.meta.arg.jobId];
        state.error = (action.payload as string) || 'Action failed';
      });
  },
});

export const { clearSavedJobs } = savedJobsSlice.actions;
export default savedJobsSlice.reducer;
