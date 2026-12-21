"use client";

import Link from "next/link";
import classes from "./BoardCard.module.scss";
import { Board } from "@myapp/shared-types";
import CreateBoardModal from "@/components/board/CreateBoardModal/CreateBoardModal";
import { useState } from "react";
import CardActions from "@/components/ui/CardActions/CardActions";
import ConfirmModal from "@/components/ui/ConfirmModal/ConfirmModal";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { boardKeys, deleteBoard } from "@/lib/board";
import { useParams } from "next/navigation";
import useAnimatedDelete from "@/hooks/useAnimatedDelete";
import clsx from "clsx";

interface BoardCardProps {
    card: Board;
    href: string;
}

export default function BoardCard({ card, href }: BoardCardProps) {
    const { workspaceId } = useParams();
    const queryClient = useQueryClient();
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    const deletion = useAnimatedDelete({
        mutationFn: () => deleteBoard(Number(workspaceId), card.id),
        onRemoved: () => queryClient.invalidateQueries({ queryKey: boardKeys.list(Number(workspaceId)) }),
    });

    return (
        <>
            {isEditOpen && <CreateBoardModal board={card} onClose={() => setIsEditOpen(false)} />}
            {deletion.isConfirmOpen && (
                <ConfirmModal
                    title="Delete board"
                    message={`Are you sure you want to delete "${card.title}"? This action cannot be undone.`}
                    onConfirm={deletion.confirm}
                    onClose={deletion.closeConfirm}
                    errorMessage={deletion.errorMessage}
                />
            )}
            <li className={clsx(classes["cards__item"], deletion.removalClassName)}>
                <Link href={href} className={classes["cards__link"]}>
                    <div className={classes["cards__item-info"]}>
                        <h3 className={classes["cards__item-title"]}>{card.title}</h3>
                        <p className={classes["cards__item-qty"]}>{card.taskCount} tasks</p>
                    </div>

                    <hr className={classes["cards__divider"]} />
                </Link>
                <CardActions
                    onEdit={() => setIsEditOpen(true)}
                    onDelete={deletion.openConfirm}
                    className={classes["buttons-action"]}
                />
            </li>
        </>
    );
}
