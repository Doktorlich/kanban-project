"use client";

import Button from "@/components/ui/Button/Button";
import Textarea from "@/components/ui/Textarea/Textarea";
import CloseModalButton from "@/components/ui/CloseModalButton";
import classes from "./TaskDetails.module.scss";
import { Calendar, MoreVertical } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteTask, getTaskById, taskKeys } from "@/lib/task";
import { columnKeys, getColumns } from "@/lib/column";
import queryState from "@/lib/query-state";
import { useRef, useState } from "react";
import useClickOutside from "@/hooks/useClickOutside";
import ConfirmModal from "@/components/ui/ConfirmModal/ConfirmModal";
import CreateTaskModal from "@/components/task/CreateTaskModal/CreateTaskModal";
import TaskComments from "@/components/task/TaskComments/TaskComments";
import TaskAttachments from "@/components/task/TaskAttachments/TaskAttachments";
import { boardKeys, getBoardById } from "@/lib/board";
import EntityAvatar from "@/components/ui/EntityAvatar/EntityAvatar";
import clsx from "clsx";
import { formatDueDate, isOverdue, toDateKey } from "@/lib/format-date";

interface TaskDetailsProps {
    isModal: boolean;
}

export default function TaskDetails({ isModal }: TaskDetailsProps) {
    const router = useRouter();
    const { workspaceId, boardId, taskId } = useParams();
    const queryClient = useQueryClient();
    const [isVisibleMenu, setIsVisibleMenu] = useState(false);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);

    const ref = useRef<HTMLDivElement>(null);
    useClickOutside(ref, () => setIsVisibleMenu(false));

    const mutationDelete = useMutation({
        mutationFn: () => deleteTask(Number(workspaceId), Number(boardId), Number(taskId)),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: columnKeys.list(Number(boardId)) });
            setIsConfirmOpen(false);
            if (isModal) {
                router.back();
            } else {
                router.push(`/workspaces/${workspaceId}/boards/${boardId}`);
            }
        },
    });

    const queryTask = useQuery({
        queryKey: taskKeys.detail(Number(taskId)),
        queryFn: () => getTaskById(Number(workspaceId), Number(boardId), Number(taskId)),
    });

    const queryColumns = useQuery({
        queryKey: columnKeys.list(Number(boardId)),
        queryFn: () => getColumns(Number(workspaceId), Number(boardId)),
    });
    const column = queryColumns.data?.find(item => item.tasks.some(columnTask => columnTask.id === Number(taskId)));

    const queryBoard = useQuery({
        queryKey: boardKeys.detail(Number(boardId)),
        queryFn: () => getBoardById(Number(workspaceId), Number(boardId)),
    });
    const stateTask = queryState(queryTask, {
        emptyMessage: "Task not found",
    });
    if (stateTask) {
        return stateTask;
    }

    const task = queryTask.data;
    if (!task) {
        return null;
    }

    // Последняя колонка считается "Готово": просроченной задача там уже не бывает
    const isDone = column !== undefined && column.id === queryColumns.data?.at(-1)?.id;
    const isTaskOverdue = !isDone && isOverdue(task.dueDate);

    const dateObj = new Date(task.createdAt);

    const formattedDate: string = dateObj.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });

    function handleDelete() {
        setIsVisibleMenu(false);
        setIsConfirmOpen(true);
    }
    function handleEdit() {
        setIsVisibleMenu(false);
        setIsEditOpen(true);
    }
    return (
        <div className={classes["task-card"]}>
            {isConfirmOpen && (
                <ConfirmModal
                    title={`Delete task: "${task.title}"?`}
                    message="This action cannot be undone."
                    onConfirm={() => mutationDelete.mutate()}
                    onClose={() => setIsConfirmOpen(false)}
                    isPending={mutationDelete.isPending}
                    errorMessage={mutationDelete.error?.message}
                />
            )}
            {isEditOpen && <CreateTaskModal task={task} onClose={() => setIsEditOpen(false)} />}

            <div className={classes["three-dots"]} ref={ref}>
                <button
                    type="button"
                    className={classes["three-dots__toggle"]}
                    onClick={() => setIsVisibleMenu(!isVisibleMenu)}
                    aria-label="Task actions"
                    aria-expanded={isVisibleMenu}
                >
                    <MoreVertical size={20} />
                </button>

                {isVisibleMenu && (
                    <div className={classes["three-dots__buttons-block"]}>
                        <Button variant={"ghost"} className={classes["three-dots__button"]} onClick={handleEdit}>
                            Edit
                        </Button>
                        <Button variant={"ghost"} className={classes["three-dots__button"]} onClick={handleDelete}>
                            Delete
                        </Button>
                    </div>
                )}
            </div>
            <div className={classes["task-card__actions"]}>
                <p className={classes["task-card__priority"]} style={{ backgroundColor: task.priority.color }}>
                    {task.priority.name}
                </p>
                {isModal ? (
                    <CloseModalButton
                        className={classes["task-card__close-btn"]}
                        aria-label={"Close modal window"}
                    ></CloseModalButton>
                ) : (
                    <Link
                        href={`/workspaces/${workspaceId}/boards/${boardId}`}
                        className={classes["task-card__close-btn"]}
                    ></Link>
                )}
            </div>

            <div className={classes["task-card__header"]}>
                <h2 className={classes["task-card__title"]}>{task.title}</h2>
                <div className={classes["task-card__breadcrumbs"]}>
                    <p className={classes["task-card__breadcrumb-item"]}>
                        in board{" "}
                        <span className={classes["task-card__breadcrumb-board"]}>{queryBoard.data?.title}</span>
                    </p>
                    <p className={classes["task-card__breadcrumb-item"]}>
                        column <span className={classes["task-card__breadcrumb-column"]}>{column?.title}</span>
                    </p>
                </div>
            </div>

            <div className={classes["task-card__meta"]}>
                <div className={classes["task-card__meta-item"]}>
                    <span className={classes["task-card__label"]}>Assignees</span>
                    <div className={classes["task-card__assignees-list"]}>
                        <ul className={classes["task-card__avatars"]}>
                            {task.owners.map(owner => (
                                <li key={owner.id}>
                                    <EntityAvatar str={owner.username} variant="user" title={owner.username} />
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className={classes["task-card__date-list"]}>
                    <div className={classes["task-card__meta-item"]}>
                        <span className={classes["task-card__label"]}>Created</span>
                        <div className={classes["task-card__date-display"]}>
                            <Calendar size={20} className={classes["task-card__date-icon"]} />
                            <time dateTime={task.createdAt} className={classes["task-card__date-text"]}>
                                {formattedDate}
                            </time>
                        </div>
                    </div>
                    <div className={classes["task-card__meta-item"]}>
                        <span className={classes["task-card__label"]}>Due date</span>
                        <div
                            className={clsx(
                                classes["task-card__date-display"],
                                isTaskOverdue && classes["task-card__date-display--overdue"],
                            )}
                        >
                            <Calendar size={20} className={classes["task-card__date-icon"]} />
                            {task.dueDate ? (
                                <time dateTime={toDateKey(task.dueDate)} className={classes["task-card__date-text"]}>
                                    {formatDueDate(task.dueDate)}
                                    {isTaskOverdue && " · overdue"}
                                </time>
                            ) : (
                                <span className={classes["task-card__date-text"]}>Not set</span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/*<div className={classes["task-card__field"]}>*/}
            {/*    <span className={classes["task-card__label"]}>Status</span>*/}
            {/*    /!*<Select options={statusOptions} defaultValue={task.status} className={classes["task-card__select"]} />*!/*/}
            {/*    SELECT*/}
            {/*</div>*/}

            <div className={classes["task-card__field"]}>
                <span className={classes["task-card__label"]}>Description</span>
                <Textarea
                    className={classes["task-card__textarea"]}
                    placeholder="description"
                    value={task?.description ?? ""}
                    disabled
                    readOnly
                />
            </div>
            <TaskAttachments />
            <hr className={classes["task-card__line"]} />
            <TaskComments />
        </div>
    );
}
