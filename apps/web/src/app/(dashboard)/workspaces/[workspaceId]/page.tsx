"use client";

import Button from "@/components/ui/Button/Button";
import BoardCard from "@/components/board/BoardCard/BoardCard";
import classes from "./page.module.scss";
import { useQuery } from "@tanstack/react-query";
import { getWorkspaceById, workspaceKeys } from "@/lib/workspace";
import { useParams } from "next/navigation";
import { boardKeys, getBoards } from "@/lib/board";
import { useState } from "react";
import CreateBoardModal from "@/components/board/CreateBoardModal/CreateBoardModal";
import queryState from "@/lib/query-state";
import Breadcrumbs from "@/components/ui/Breadcrumbs/Breadcrumbs";
import { getMembers, memberKeys } from "@/lib/member";
import { getCurrentUser, userKeys } from "@/lib/auth";
import MembersModal from "@/components/workspace/MembersModal/MembersModal";

export default function WorkspacePage() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isMembersOpen, setIsMembersOpen] = useState(false);

    const { workspaceId } = useParams();

    const queryWorkspace = useQuery({
        queryKey: workspaceKeys.detail(Number(workspaceId)),
        queryFn: () => getWorkspaceById(Number(workspaceId)),
    });

    const queryBoards = useQuery({
        queryKey: boardKeys.list(Number(workspaceId)),
        queryFn: () => getBoards(Number(workspaceId)),
    });
    const queryMembers = useQuery({
        queryKey: memberKeys.list(Number(workspaceId)),
        queryFn: () => getMembers(Number(workspaceId)),
    });
    const queryCurrentUser = useQuery({ queryKey: userKeys.me, queryFn: getCurrentUser, staleTime: Infinity });
    const currentRole = queryMembers.data?.find(member => member.user.id === queryCurrentUser.data?.id)?.role;

    const stateWorkspace = queryState(queryWorkspace, {
        isEmpty: data => !data,
        emptyMessage: "Workspace not found",
    });

    if (stateWorkspace) {
        return stateWorkspace;
    }

    function renderContent() {
        const stateBoards = queryState(queryBoards, {
            emptyMessage: "No boards yet — create your first one",
        });
        if (stateBoards) {
            return stateBoards;
        }
        if (!queryBoards.data) return null;
        return (
            <ul className={classes["workspace-cards__list"]}>
                {queryBoards.data.map(board => {
                    return (
                        <BoardCard card={board} key={board.id} href={`/workspaces/${workspaceId}/boards/${board.id}`} />
                    );
                })}
                <li className={classes["cards__item"]}>
                    <Button
                        type={"button"}
                        className={classes["workspace-cards__add-board"]}
                        onClick={() => setIsModalOpen(true)}
                    >
                        <span>+</span>
                        <p>Create board</p>
                    </Button>
                </li>
            </ul>
        );
    }

    return (
        <div className={classes["workspace"]}>
            <header className={classes["workspace-header"]}>
                <div className={classes["workspace-header__title-block"]}>
                    <Breadcrumbs
                        items={[
                            { label: "Workspaces", href: "/workspaces" },
                            { label: queryWorkspace.data?.title ?? "" },
                        ]}
                    />
                    <h2 className={classes["workspace-header__title"]}>{queryWorkspace.data?.title}</h2>
                    {currentRole && <p className={classes["workspace-header__role"]}>Your role: {currentRole}</p>}
                </div>
                <div className={classes["workspace-header__actions"]}>
                    <Button type={"button"} variant={"secondary"} onClick={() => setIsMembersOpen(true)}>
                        Members{queryMembers.data ? ` (${queryMembers.data.length})` : ""}
                    </Button>
                    <Button
                        type={"button"}
                        className={classes["workspace-header__add-board"]}
                        onClick={() => setIsModalOpen(true)}
                    >
                        + New board
                    </Button>
                </div>
            </header>

            <section className={classes["workspace-cards"]}>
                {isModalOpen && <CreateBoardModal onClose={() => setIsModalOpen(false)} />}
                {isMembersOpen && (
                    <MembersModal
                        workspaceId={Number(workspaceId)}
                        currentUserId={queryCurrentUser.data?.id}
                        onClose={() => setIsMembersOpen(false)}
                    />
                )}
                {renderContent()}
            </section>
        </div>
    );
}
