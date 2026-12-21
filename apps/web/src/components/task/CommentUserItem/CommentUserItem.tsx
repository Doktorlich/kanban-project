import type { TaskComment } from "@myapp/shared-types";
import classes from "./CommentUserItem.module.scss";
import { formatChatDate, isEdited } from "@/lib/format-date";
import { MoreHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import Button from "@/components/ui/Button/Button";
import useClickOutside from "@/hooks/useClickOutside";
import { useParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { commentKeys, deleteComment } from "@/lib/comment";
import ConfirmModal from "@/components/ui/ConfirmModal/ConfirmModal";
import CommentEditForm from "@/components/task/CommentEditForm/CommentEditForm";
import useAnimatedDelete from "@/hooks/useAnimatedDelete";
import clsx from "clsx";

interface CommentUserItemProps {
    comment: TaskComment;
    isEditing: boolean;
    onStartEdit: () => void;
    onStopEdit: () => void;
}

export default function CommentUserItem({ comment, isEditing, onStartEdit, onStopEdit }: CommentUserItemProps) {
    const { workspaceId, boardId, taskId } = useParams();
    const queryClient = useQueryClient();

    const [isVisibleMenu, setIsVisibleMenu] = useState(false);

    const ref = useRef<HTMLDivElement>(null);
    useClickOutside(ref, () => setIsVisibleMenu(false));

    const { user, text, createdAt, updatedAt, isAuthor } = comment;

    const deletion = useAnimatedDelete({
        mutationFn: () => deleteComment(Number(workspaceId), Number(boardId), Number(taskId), comment.id),
        onRemoved: () => queryClient.invalidateQueries({ queryKey: commentKeys.list(Number(taskId)) }),
    });

    function handleDelete() {
        setIsVisibleMenu(false);
        deletion.openConfirm();
    }
    function handleEdit() {
        setIsVisibleMenu(false);
        onStartEdit();
    }
    return (
        <li className={clsx(classes["task-card__comment-item"], deletion.removalClassName)}>
            {deletion.isConfirmOpen && (
                <ConfirmModal
                    title="Delete comment?"
                    message="This action cannot be undone."
                    onConfirm={deletion.confirm}
                    onClose={deletion.closeConfirm}
                    errorMessage={deletion.errorMessage}
                />
            )}
            <span className={classes["task-card__comment-avatar"]}>{user.username.charAt(0).toUpperCase()}</span>
            <div className={classes["task-card__comment-body"]}>
                <time dateTime={createdAt} className={classes["task-card__date-create"]}>
                    {formatChatDate(createdAt)}
                </time>
                {isAuthor && !isEditing && (
                    <div className={classes["three-dots"]} ref={ref}>
                        <MoreHorizontal
                            onClick={() => setIsVisibleMenu(!isVisibleMenu)}
                            className={classes["three-dots__dots"]}
                        />

                        {isVisibleMenu && (
                            <div className={classes["three-dots__buttons-block"]}>
                                <Button
                                    variant={"ghost"}
                                    className={classes["three-dots__button"]}
                                    onClick={handleEdit}
                                >
                                    Edit
                                </Button>
                                <Button
                                    variant={"ghost"}
                                    className={classes["three-dots__button"]}
                                    onClick={handleDelete}
                                >
                                    Delete
                                </Button>
                            </div>
                        )}
                    </div>
                )}
                <h4 className={classes["task-card__comment-author"]}>
                    {user.firstName} {user.lastName}
                </h4>
                {isEditing ? (
                    <CommentEditForm comment={comment} onClose={onStopEdit} />
                ) : (
                    <p className={classes["task-card__comment-text"]}>
                        {text}
                        {isEdited(createdAt, updatedAt) && (
                            <span
                                className={classes["task-card__comment-edited"]}
                                title={`Edited ${formatChatDate(updatedAt)}`}
                            >
                                (edited)
                            </span>
                        )}
                    </p>
                )}
            </div>
        </li>
    );
}
