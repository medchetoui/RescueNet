import { create } from 'zustand';

export interface IncidentFilterState {
  statusFilter: string | null;
  categoryFilter: string | null;
  teamTypeFilter: string | null;
  unlocatedOnly: boolean;
  lastViewedReference: string | null;
  setStatusFilter: (status: string | null) => void;
  setCategoryFilter: (category: string | null) => void;
  setTeamTypeFilter: (teamType: string | null) => void;
  setUnlocatedOnly: (value: boolean) => void;
  setLastViewedReference: (ref: string | null) => void;
  resetFilters: () => void;
}

export const useFilterStore = create<IncidentFilterState>((set) => ({
  statusFilter: null,
  categoryFilter: null,
  teamTypeFilter: null,
  unlocatedOnly: false,
  lastViewedReference: null,
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setCategoryFilter: (categoryFilter) => set({ categoryFilter }),
  setTeamTypeFilter: (teamTypeFilter) => set({ teamTypeFilter }),
  setUnlocatedOnly: (unlocatedOnly) => set({ unlocatedOnly }),
  setLastViewedReference: (lastViewedReference) => set({ lastViewedReference }),
  resetFilters: () =>
    set({
      statusFilter: null,
      categoryFilter: null,
      teamTypeFilter: null,
      unlocatedOnly: false,
    }),
}));
