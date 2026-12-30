import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface UiState {
  themeMode: 'light' | 'dark';
  activeRoleBadge: string | null;
  lastSyncedAt: string | null;
}

const initialState: UiState = {
  themeMode: 'light',
  activeRoleBadge: null,
  lastSyncedAt: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setThemeMode(state, action: PayloadAction<'light' | 'dark'>) {
      state.themeMode = action.payload;
    },
    setActiveRoleBadge(state, action: PayloadAction<string | null>) {
      state.activeRoleBadge = action.payload;
    },
    markSynced(state, action: PayloadAction<string>) {
      state.lastSyncedAt = action.payload;
    },
  },
});

export const { setThemeMode, setActiveRoleBadge, markSynced } = uiSlice.actions;
export default uiSlice.reducer;
