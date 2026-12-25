import classes from "./TaskCard.module.scss";
import { Task } from "@myapp/shared-types";
import EntityAvatar from "@/components/ui/EntityAvatar/EntityAvatar";
import clsx from "clsx";
import { Calendar } from "lucide-react";
import { formatDueDate, isOverdue } from "@/lib/format-date";

interface TaskCardViewProps {
    task: Task;
    isDone?: boolean; // задача лежит в последней колонке: просроченной она уже не считается
}

export default function TaskCardView({ task, isDone }: TaskCardViewProps) {
    const isTaskOverdue = !isDone && isOverdue(task.dueDate);
    return (
        <>
            <div className={classes["task-card__top-container"]}>
                <span className={classes["task-card__priority"]} style={{ backgroundColor: task.priority.color }}>
                    {task.priority.name}
                </span>
                {task.dueDate && (
                    <span
                        className={clsx(classes["task-card__due"], isTaskOverdue && classes["task-card__due--overdue"])}
                    >
                        <b>Due date:</b>
                        {formatDueDate(task.dueDate)}
                        {isTaskOverdue && " · overdue"}
                    </span>
                )}
            </div>

            <h3 className={classes["task-card__title"]}>{task.title}</h3>
            <p className={classes["task-card__description"]}>{task.description}</p>

            <div className={classes["task-card__owners"]}>
                <ul className={classes["owners__list"]}>
                    {task.owners.map(owner => (
                        <li key={owner.id} className={classes["owners__item"]}>
                            <EntityAvatar str={owner.username} variant="user" title={owner.username} />
                        </li>
                    ))}
                </ul>
            </div>
        </>
    );
}
