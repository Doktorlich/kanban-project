"use client";

import classes from "./BoardControls.module.scss";

import { useQuery } from "@tanstack/react-query";

import type { AppDispatch, RootState } from "@/store";
import { useDispatch, useSelector } from "react-redux";
import { getPriorities, priorityKeys } from "@/lib/priority";
import Select from "@/components/ui/Select/Select";
import Input from "@/components/ui/Input/Input";
import { setPriorityFilter, setSearchQuery, setSortBy, resetFilters } from "@/store/boardFilters.slice";
import Button from "@/components/ui/Button/Button";

const SORT_OPTIONS = [
    { value: "", label: "No sorting" },
    { value: "updatedAt-desc", label: "Newest first" },
    { value: "updatedAt-asc", label: "Oldest first" },
];

interface BoardControlsProps {
    isDragDisabled?: boolean;
}
export default function BoardControls({ isDragDisabled }: BoardControlsProps) {
    const dispatch = useDispatch<AppDispatch>();
    const { priorityId, sortBy, searchQuery } = useSelector((state: RootState) => state.boardFilters);
    const queryPriorities = useQuery({ queryKey: priorityKeys.all, queryFn: getPriorities, staleTime: Infinity });

    const priorityOptions = [
        { value: "", label: "All priorities" },
        ...(queryPriorities.data ?? []).map(priority => ({ value: String(priority.id), label: priority.name })),
    ];
    const hasActiveFilters = priorityId !== null || sortBy !== null || searchQuery !== "";
    return (
        <>
            <div className={classes["board-controls"]}>
                <Select
                    className={classes["board-controls__select"]}
                    aria-label="Filter by priority"
                    value={priorityId ?? ""}
                    onChange={event =>
                        dispatch(setPriorityFilter(event.target.value ? Number(event.target.value) : null))
                    }
                    options={priorityOptions}
                />
                <Select
                    className={classes["board-controls__select"]}
                    aria-label="Sort tasks"
                    value={sortBy ?? ""}
                    onChange={event =>
                        dispatch(
                            setSortBy(
                                event.target.value === ""
                                    ? null
                                    : (event.target.value as "updatedAt-asc" | "updatedAt-desc"),
                            ),
                        )
                    }
                    options={SORT_OPTIONS}
                />
                <Input
                    variant="search"
                    className={classes["board-controls__search"]}
                    type="text"
                    placeholder="Search tasks..."
                    value={searchQuery}
                    onChange={event => dispatch(setSearchQuery(event.target.value))}
                />
                <Button
                    type="button"
                    variant="secondary"
                    className={classes["board-controls__reset"]}
                    onClick={() => dispatch(resetFilters())}
                    disabled={!hasActiveFilters}
                >
                    Reset
                </Button>
            </div>
            {isDragDisabled && <p className={classes["board-controls__hint"]}>Clear filters to enable drag and drop</p>}
        </>
    );
}
