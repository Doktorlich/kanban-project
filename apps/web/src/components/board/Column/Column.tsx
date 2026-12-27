import { ReactNode, useState } from "react";
import Button from "@/components/ui/Button/Button";
import classes from "./Column.module.scss";
import ColumnTitle from "./ColumnTitle/ColumnTitle";
import { type Column } from "@myapp/shared-types";
import { Trash } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { columnKeys, deleteColumn } from "@/lib/column";
import { useParams } from "next/navigation";
import ConfirmModal from "@/components/ui/ConfirmModal/ConfirmModal";
import CreateTaskModal from "@/components/task/CreateTaskModal/CreateTaskModal";
import { useDroppable } from "@dnd-kit/core";
import useAnimatedDelete from "@/hooks/useAnimatedDelete";
import DropdownMenu from "@/components/ui/DropdownMenu/DropdownMenu";
import clsx from "clsx";

interface ColumnProps {
    children: ReactNode;
    column: Column;
    countTasks: number | undefined;
    totalTasks: number;
    moveTasksTo?: string;
}

export default function Column({ children, countTasks, column, totalTasks, moveTasksTo }: ColumnProps) {
    const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const { setNodeRef } = useDroppable({
        id: `column-${column.id}`,
        data: { type: "column", columnId: column.id },
    });
    const { workspaceId, boardId } = useParams();
    const queryClient = useQueryClient();
    const deletion = useAnimatedDelete({
        mutationFn: () => deleteColumn(Number(workspaceId), Number(boardId), column.id),
        onRemoved: () => queryClient.invalidateQueries({ queryKey: columnKeys.list(Number(boardId)) }),
    });
    function getDeleteMessage() {
        if (totalTasks === 0) return "This column is empty.";
        const taskLabel = totalTasks === 1 ? "1 task" : `${totalTasks} tasks`;
        if (moveTasksTo) return `${taskLabel} will be moved to "${moveTasksTo}".`;
        return `${taskLabel} will be deleted, because this is the only column on the board.`;
    }
    return (
        <>
            {deletion.isConfirmOpen && (
                <ConfirmModal
                    title={`Delete column "${column.title}"?`}
                    message={getDeleteMessage()}
                    onConfirm={deletion.confirm}
                    onClose={deletion.closeConfirm}
                    errorMessage={deletion.errorMessage}
                />
            )}
            <section className={clsx(classes.column, deletion.removalClassName)} ref={setNodeRef} data-testid="column">
                <div className={classes["container"]}>
                    <header className={classes["column__header"]}>
                        <span className={classes["column__header-count"]}>
                            <b>{countTasks}</b>
                        </span>
                        <ColumnTitle
                            key={column.title}
                            title={column.title}
                            columnId={column.id}
                            isEditing={isEditingTitle}
                            onEditingChange={setIsEditingTitle}
                        />

                        {!isEditingTitle && (
                            <>
                                <Button
                                    variant={"ghost"}
                                    type={"button"}
                                    className={classes["column__create-board"]}
                                    aria-label={"Add task"}
                                    onClick={() => setIsCreateTaskOpen(true)}
                                ></Button>
                                <DropdownMenu
                                    className={classes["column__menu"]}
                                    label="Column actions"
                                    items={[
                                        { label: "Rename", onClick: () => setIsEditingTitle(true) },
                                        { label: "Delete", onClick: deletion.openConfirm, danger: true },
                                    ]}
                                />
                            </>
                        )}
                    </header>
                </div>
                {children}
            </section>
            {isCreateTaskOpen && <CreateTaskModal columnId={column.id} onClose={() => setIsCreateTaskOpen(false)} />}
        </>
    );
}
