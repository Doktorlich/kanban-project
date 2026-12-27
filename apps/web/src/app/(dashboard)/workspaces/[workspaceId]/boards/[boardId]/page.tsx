"use client";

import Column from "@/components/board/Column/Column";
import TaskCard from "@/components/task/TaskCard/TaskCard";
import classes from "./page.module.scss";
import clsx from "clsx";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { boardKeys, getBoardById } from "@/lib/board";
import queryState from "@/lib/query-state";
import { columnKeys, createColumn, createDefaultColumns, getColumns } from "@/lib/column";
import Button from "@/components/ui/Button/Button";
import { Plus } from "lucide-react";
import type { RootState } from "@/store";
import { useSelector } from "react-redux";
import { filterTasksByPriority, filterTasksBySearch, sortTasksByUpdatedAt } from "@/lib/task-filters";
import BoardControls from "@/components/board/BoardControls/BoardControls";
import { DndContext } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import TaskCardOverlay from "@/components/task/TaskCard/TaskCardOverlay";
import useBoardDnd from "@/hooks/useBoardDnd";
import useBoardSocket from "@/hooks/useBoardSocket";
import { getWorkspaceById, workspaceKeys } from "@/lib/workspace";
import Breadcrumbs from "@/components/ui/Breadcrumbs/Breadcrumbs";

const DEFAULT_COLUMN_TITLE = { title: "NEW COLUMN" };
export default function BoardsPage() {
    const { workspaceId, boardId } = useParams();
    const queryClient = useQueryClient();
    const { priorityId, sortBy, searchQuery } = useSelector((state: RootState) => state.boardFilters);

    const isDragDisabled = searchQuery.trim() !== "" || priorityId !== null || sortBy !== null;

    const queryBoard = useQuery({
        queryKey: boardKeys.detail(Number(boardId)),
        queryFn: () => getBoardById(Number(workspaceId), Number(boardId)),
    });
    const queryWorkspace = useQuery({
        queryKey: workspaceKeys.detail(Number(workspaceId)),
        queryFn: () => getWorkspaceById(Number(workspaceId)),
    });
    const createColumnMutation = useMutation({
        mutationFn: () => createColumn(Number(workspaceId), Number(boardId), DEFAULT_COLUMN_TITLE),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: columnKeys.list(Number(boardId)) });
        },
    });
    const defaultColumnsMutation = useMutation({
        mutationFn: () => createDefaultColumns(Number(workspaceId), Number(boardId)),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: columnKeys.list(Number(boardId)) });
        },
    });
    const queryColumns = useQuery({
        queryKey: columnKeys.list(Number(boardId)),
        queryFn: () => getColumns(Number(workspaceId), Number(boardId)),
    });

    const { localColumns, activeTask, dndContextProps, isDragging } = useBoardDnd(queryColumns.data);
    useBoardSocket(Number(boardId), isDragging);
    const stateBoard = queryState(queryBoard, {
        emptyMessage: "Board not found",
    });
    if (stateBoard) {
        return stateBoard;
    }
    const columnItemClassName = clsx(classes["board-column__item"], classes["board-column__item--empty"]);

    function renderContent() {
        if (queryColumns.isSuccess && queryColumns.data.length === 0) {
            return (
                <div className={classes["board-page__empty"]}>
                    <p>No columns yet — create your first one</p>
                    <Button
                        type={"button"}
                        variant={"secondary"}
                        onClick={() => defaultColumnsMutation.mutate()}
                        disabled={defaultColumnsMutation.isPending}
                    >
                        Add default columns
                    </Button>
                    {defaultColumnsMutation.isError && <p>{defaultColumnsMutation.error.message}</p>}
                </div>
            );
        }
        const stateColumn = queryState(queryColumns, {
            emptyMessage: "No columns yet — create your first one",
        });
        if (stateColumn) {
            return stateColumn;
        }

        if (!localColumns) return null;

        return (
            <DndContext {...dndContextProps}>
                <ul className={classes["column__list"]}>
                    {localColumns.map((col, index) => {
                        const searchedTasks = filterTasksBySearch(col.tasks, searchQuery);
                        const filteredTasks = filterTasksByPriority(searchedTasks, priorityId);
                        const sortedTasks = sortTasksByUpdatedAt(filteredTasks, sortBy);
                        return (
                            <li key={col.id} className={classes["column__item"]}>
                                <SortableContext
                                    items={sortedTasks.map(t => t.id)}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <Column
                                        countTasks={sortedTasks.length}
                                        column={col}
                                        totalTasks={col.tasks.length}
                                        moveTasksTo={localColumns.find(other => other.id !== col.id)?.title}
                                    >
                                        <ul className={classes["board-column__list"]}>
                                            {sortedTasks.length === 0 ? (
                                                <li className={columnItemClassName}>
                                                    <p className={classes["board-column__empty-text"]}>No tasks</p>
                                                </li>
                                            ) : (
                                                sortedTasks.map(task => {
                                                    return (
                                                        <TaskCard
                                                            key={task.id}
                                                            task={task}
                                                            href={`/workspaces/${workspaceId}/boards/${boardId}/tasks/${task.id}`}
                                                            isDragDisabled={isDragDisabled}
                                                            isDone={index === localColumns.length - 1}
                                                        />
                                                    );
                                                })
                                            )}
                                        </ul>
                                    </Column>
                                </SortableContext>
                            </li>
                        );
                    })}
                </ul>
                <TaskCardOverlay task={activeTask} />
            </DndContext>
        );
    }

    return (
        <div className={classes["board-page"]}>
            <header className={classes["board-page__header"]}>
                <Breadcrumbs
                    items={[
                        { label: "Workspaces", href: "/workspaces" },
                        { label: queryWorkspace.data?.title ?? "…", href: `/workspaces/${workspaceId}` },
                        { label: queryBoard.data?.title ?? "" },
                    ]}
                />
                <div className={classes["board-page__title-wrapper"]}>
                    <h2 className={classes["board-page__title"]}>{queryBoard.data?.title}</h2>

                    <Button type={"button"} variant={"primary"} onClick={() => createColumnMutation.mutate()}>
                        Add New Column
                        <Plus size={24} />
                    </Button>
                </div>
                <BoardControls isDragDisabled={isDragDisabled} />
            </header>
            {renderContent()}
        </div>
    );
}
