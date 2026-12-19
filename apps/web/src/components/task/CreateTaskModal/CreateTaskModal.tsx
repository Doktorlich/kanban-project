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
        },
    });
    const queryPriorities = useQuery({
        queryKey: priorityKeys.all,
        queryFn: getPriorities,
        staleTime: Infinity,
    });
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
            <form onSubmit={handleSubmit(data => mutation.mutate(data))} className={classes.form}>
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
