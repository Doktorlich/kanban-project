import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type SortOption = "updatedAt-asc" | "updatedAt-desc" | null;

interface BoardFiltersState {
    priorityId: number | null;
    sortBy: SortOption;
    searchQuery: string;
}
const initialState: BoardFiltersState = {
    priorityId: null,
    sortBy: null,
    searchQuery: "",
};

const boardFiltersSlice = createSlice({
    name: "boardFilters",
    initialState,
    reducers: {
        setPriorityFilter: (state, action: PayloadAction<number | null>) => {
            state.priorityId = action.payload;
        },
        setSortBy: (state, action: PayloadAction<SortOption>) => {
            state.sortBy = action.payload;
        },
        setSearchQuery: (state, action: PayloadAction<string>) => {
            state.searchQuery = action.payload;
        },
        resetFilters: () => initialState,
    },
});

export const { setPriorityFilter, setSortBy, setSearchQuery, resetFilters } = boardFiltersSlice.actions;
export default boardFiltersSlice.reducer;
