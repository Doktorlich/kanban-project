import classes from "@/components/ui/Modal/ModalForm.module.scss";
import Select from "@/components/ui/Select/Select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Task, taskSchema } from "@myapp/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { createTask, taskKeys, TaskPayloadCreate, TaskPayloadUpdate, updateTask } from "@/lib/task";
import Modal from "@/components/ui/Modal/Modal";
import InputLabel from "@/components/ui/InputLabel/InputLabel";
import Button from "@/components/ui/Button/Button";
import Textarea from "@/components/ui/Textarea/Textarea";
import { columnKeys } from "@/lib/column";
import { getPriorities, priorityKeys } from "@/lib/priority";
import { useState } from "react";
import EntityAvatar from "@/components/ui/EntityAvatar/EntityAvatar";
import { getMembers, memberKeys } from "@/lib/member";
import { getCurrentUser, userKeys } from "@/lib/auth";
import taskClasses from "./CreateTaskModal.module.scss";
import { toDateKey } from "@/lib/format-date";

interface CreateTaskModalProps {
    onClose: () => void;
    columnId?: number;
    task?: Task;
}

export default function CreateTaskModal({ onClose, columnId, task }: CreateTaskModalProps) {
    const queryClient = useQueryClient();
    const { workspaceId, boardId } = useParams();
    const isEditMode = Boolean(task);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(isEditMode ? taskSchema.updateTaskSchema : taskSchema.createTaskSchema),
        defaultValues: {
            title: task?.title ?? "",
            description: task?.description ?? "",
            priorityId: task?.priority.id,
            dueDate: task?.dueDate ? toDateKey(task.dueDate) : undefined,
        },
    });
    const queryPriorities = useQuery({
        queryKey: priorityKeys.all,
        queryFn: getPriorities,
        staleTime: Infinity,
    });

    const queryMembers = useQuery({
        queryKey: memberKeys.list(Number(workspaceId)),
        queryFn: () => getMembers(Number(workspaceId)),
    });

    const queryCurrentUser = useQuery({ queryKey: userKeys.me, queryFn: getCurrentUser, staleTime: Infinity });

    // null значит "ничего не меняли": при создании исполнителем будет сам автор, при правке прежний список
    const [pickedOwnerIds, setPickedOwnerIds] = useState<number[] | null>(null);
    const defaultOwnerIds = task
        ? task.owners.map(owner => owner.id)
        : queryCurrentUser.data
          ? [queryCurrentUser.data.id]
          : [];
    const ownerIds = pickedOwnerIds ?? defaultOwnerIds;

    function toggleOwner(userId: number) {
        setPickedOwnerIds(ownerIds.includes(userId) ? ownerIds.filter(id => id !== userId) : [...ownerIds, userId]);
    }

    const mutation = useMutation({
        mutationFn: (data: TaskPayloadCreate | TaskPayloadUpdate) => {
            return isEditMode
                ? updateTask(Number(workspaceId), Number(boardId), task!.id, data)
                : createTask(Number(workspaceId), Number(boardId), Number(columnId), data as TaskPayloadCreate);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: columnKeys.list(Number(boardId)) });
            if (task) {
                queryClient.invalidateQueries({ queryKey: taskKeys.detail(task.id) });
            }
            onClose();
        },
    });
    return (
        <Modal onClose={onClose} size="sm">
            <form onSubmit={handleSubmit(data => mutation.mutate({ ...data, ownerIds }))}>
                <h3 className={classes["form__title"]}>{isEditMode ? "Update task" : "Create task"}</h3>

                <InputLabel
                    type={"text"}
                    id={"title"}
                    {...register("title")}
                    className={classes["form__input"]}
                    labelClassName={classes["form__field"]}
                >
                    Write name title task
                </InputLabel>

                <label htmlFor="priorityId" className={classes["form__field"]}>
                    Priority
                    <Select
                        id="priorityId"
                        defaultValue={task?.priority.id ?? ""}
                        {...register("priorityId", { valueAsNumber: true })}
                        className={classes["form__select"]}
                        options={[
                            { value: "", label: "Select priority", disabled: true },
                            ...(queryPriorities.data ?? []).map(priority => ({
                                value: String(priority.id),
                                label: priority.name,
                            })),
                        ]}
                    />
                </label>

                <label htmlFor="description" className={classes["form__field"]}>
                    Description
                    <Textarea id={"description"} {...register("description")} className={classes["form__textarea"]} />
                </label>

                <label htmlFor="dueDate" className={classes["form__field"]}>
                    Due date
                    <input
                        id="dueDate"
                        type="date"
                        {...register("dueDate", { setValueAs: value => (value === "" ? null : value) })}
                        className={classes["form__input"]}
                    />
                </label>

                <fieldset className={taskClasses["form__assignees"]}>
                    <legend>Assignees</legend>
                    <ul className={taskClasses["form__assignees-list"]}>
                        {queryMembers.data?.map(member => (
                            <li key={member.id}>
                                <label className={taskClasses["form__assignee"]}>
                                    <input
                                        type="checkbox"
                                        checked={ownerIds.includes(member.user.id)}
                                        onChange={() => toggleOwner(member.user.id)}
                                    />
                                    <EntityAvatar str={member.user.username} variant={"user"} />
                                    <span>{member.user.username}</span>
                                </label>
                            </li>
                        ))}
                    </ul>
                </fieldset>

                {errors.dueDate && <p className={classes["form__error"]}>{errors.dueDate.message}</p>}
                {errors.title && <p className={classes["form__error"]}>{errors.title.message}</p>}
                {errors.description && <p className={classes["form__error"]}>{errors.description.message}</p>}
                {errors.priorityId && <p className={classes["form__error"]}>{errors.priorityId.message}</p>}
                {mutation.isError && <p className={classes["form__error"]}>{mutation.error.message}</p>}

                <div className={classes["form__button-list"]}>
                    <Button type={"submit"} variant={"primary"} disabled={mutation.isPending}>
                        {isEditMode ? "Save" : "Create"}
                    </Button>
                    <Button type={"button"} variant={"ghost"} onClick={onClose} disabled={mutation.isPending}>
                        Cancel
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
