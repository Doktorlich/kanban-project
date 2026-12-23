"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import clsx from "clsx";
import { memberSchema, type WorkspaceMember } from "@myapp/shared-types";
import Modal from "@/components/ui/Modal/Modal";
import Button from "@/components/ui/Button/Button";
import InputLabel from "@/components/ui/InputLabel/InputLabel";
import Select from "@/components/ui/Select/Select";
import ConfirmModal from "@/components/ui/ConfirmModal/ConfirmModal";
import EntityAvatar from "@/components/ui/EntityAvatar/EntityAvatar";
import formClasses from "@/components/ui/Modal/ModalForm.module.scss";
import classes from "./MembersModal.module.scss";
import { getMembers, memberKeys, updateMembers, type MembersChanges } from "@/lib/member";
import { workspaceKeys } from "@/lib/workspace";

type Role = "owner" | "member";

const ROLE_OPTIONS = [
    { value: "member", label: "Member" },
    { value: "owner", label: "Owner" },
];

// Строка списка в окне. Все правки живут только здесь, пока не нажато Save
interface MemberRow {
    key: string;
    memberId?: number; // у новых участников id ещё нет: его создаст сервер при сохранении
    userId?: number;
    email?: string; // только у новых
    title: string; // ник или email
    subtitle?: string;
    role: Role;
    originalRole: Role;
    isNew: boolean;
    isRemoved: boolean;
}

function toRows(members: WorkspaceMember[]): MemberRow[] {
    return members.map(member => ({
        key: `member-${member.id}`,
        memberId: member.id,
        userId: member.user.id,
        title: member.user.username,
        subtitle: `${member.user.firstName} ${member.user.lastName}`,
        role: member.role as Role,
        originalRole: member.role as Role,
        isNew: false,
        isRemoved: false,
    }));
}

interface MembersModalProps {
    workspaceId: number;
    currentUserId?: number;
    onClose: () => void;
}

export default function MembersModal({ workspaceId, currentUserId, onClose }: MembersModalProps) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [draft, setDraft] = useState<MemberRow[] | null>(null);
    const [localError, setLocalError] = useState<string | null>(null);
    const [isDiscardOpen, setIsDiscardOpen] = useState(false);

    const queryMembers = useQuery({
        queryKey: memberKeys.list(workspaceId),
        queryFn: () => getMembers(workspaceId),
        refetchOnMount: "always", // при каждом открытии окна список запрашивается заново
    });

    // Пока правок нет, показываем данные сервера; после первой правки работаем с черновиком
    const rows = draft ?? toRows(queryMembers.data ?? []);
    const myMember = queryMembers.data?.find(member => member.user.id === currentUserId);
    const isOwner = myMember?.role === "owner";
    const hasChanges = rows.some(row => row.isNew || row.isRemoved || row.role !== row.originalRole);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm({ resolver: zodResolver(memberSchema.addMemberSchema) });

    const saveMutation = useMutation({
        mutationFn: (changes: MembersChanges) => updateMembers(workspaceId, changes),
        onSuccess: (updatedMembers, changes) => {
            queryClient.setQueryData(memberKeys.list(workspaceId), updatedMembers);
            queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
            setDraft(null);
            // Вышли из воркспейса сами: доступа к нему больше нет
            if (myMember && changes.remove.includes(myMember.id)) {
                router.push("/workspaces");
            } else {
                onClose();
            }
        },
    });

    function updateRows(change: (current: MemberRow[]) => MemberRow[]) {
        setDraft(change(rows));
        setLocalError(null);
        saveMutation.reset();
    }

    function handleAdd({ email }: { email: string }) {
        const normalized = email.toLowerCase();
        if (rows.some(row => row.email === normalized)) {
            setLocalError("This email is already in the list");
            return;
        }
        updateRows(current => [
            ...current,
            {
                key: `new-${normalized}`,
                email: normalized,
                title: normalized,
                role: "member",
                originalRole: "member",
                isNew: true,
                isRemoved: false,
            },
        ]);
        reset();
    }

    function handleRoleChange(key: string, role: Role) {
        updateRows(current => current.map(row => (row.key === key ? { ...row, role } : row)));
    }

    // Новую строку убираем совсем, существующую помечаем на удаление (её можно вернуть кнопкой Undo)
    function handleToggleRemove(target: MemberRow) {
        if (target.isNew) {
            updateRows(current => current.filter(row => row.key !== target.key));
            return;
        }
        updateRows(current =>
            current.map(row => (row.key === target.key ? { ...row, isRemoved: !row.isRemoved } : row)),
        );
    }

    function handleSave() {
        const remainingOwners = rows.filter(row => !row.isNew && !row.isRemoved && row.role === "owner").length;
        if (remainingOwners === 0) {
            setLocalError("Workspace must have at least one owner");
            return;
        }
        saveMutation.mutate({
            add: rows.filter(row => row.isNew).map(row => row.email as string),
            roles: rows
                .filter(row => !row.isNew && !row.isRemoved && row.role !== row.originalRole)
                .map(row => ({ memberId: row.memberId as number, role: row.role })),
            remove: rows.filter(row => !row.isNew && row.isRemoved).map(row => row.memberId as number),
        });
    }

    function requestClose() {
        if (hasChanges) {
            setIsDiscardOpen(true);
        } else {
            onClose();
        }
    }

    const errorMessage = localError ?? saveMutation.error?.message;

    return (
        <Modal
            // Esc тоже спрашивает про несохранённые правки (без правок окно закрывается как обычно)
            onCancel={event => {
                if (hasChanges) {
                    event.preventDefault();
                    setIsDiscardOpen(true);
                }
            }}
            onClose={onClose}
        >
            {isDiscardOpen && (
                <ConfirmModal
                    title="Discard changes?"
                    message="You have unsaved changes. Close without saving?"
                    confirmLabel="Discard"
                    cancelLabel="Keep editing"
                    onConfirm={onClose}
                    onClose={() => setIsDiscardOpen(false)}
                />
            )}

            <div className={formClasses.form}>
                <h3 className={formClasses["form__title"]}>Workspace members</h3>

                {isOwner && (
                    <form className={classes["members__add"]} onSubmit={handleSubmit(handleAdd)}>
                        <InputLabel
                            type={"email"}
                            id={"member-email"}
                            placeholder={"user@example.com"}
                            {...register("email")}
                            className={formClasses["form__input"]}
                            labelClassName={formClasses["form__field"]}
                        >
                            Add member by email
                        </InputLabel>
                        <Button type={"submit"} variant={"secondary"}>
                            Add
                        </Button>
                    </form>
                )}
                {errors.email && <p className={formClasses["form__error"]}>{errors.email.message}</p>}

                {queryMembers.isPending && <p className={formClasses["form__message"]}>Loading...</p>}
                {queryMembers.isError && <p className={formClasses["form__error"]}>{queryMembers.error.message}</p>}

                <ul className={classes["members__list"]}>
                    {rows.map(row => {
                        const isSelf = row.userId !== undefined && row.userId === currentUserId;
                        // member может менять только свою строку (покинуть воркспейс)
                        const canChange = isOwner || isSelf;
                        let actionLabel = isSelf ? "Leave" : "Remove";
                        if (row.isRemoved) actionLabel = "Undo";

                        return (
                            <li
                                key={row.key}
                                className={clsx(
                                    classes["members__item"],
                                    row.isRemoved && classes["members__item--removed"],
                                )}
                            >
                                <EntityAvatar str={row.title} variant={"user"} />
                                <div className={classes["members__info"]}>
                                    <span className={classes["members__name"]}>
                                        {row.title}
                                        {isSelf && " (you)"}
                                    </span>
                                    <span className={classes["members__full-name"]}>
                                        {row.isNew && "Will be added on save"}
                                        {row.isRemoved && "Will be removed on save"}
                                        {!row.isNew && !row.isRemoved && row.subtitle}
                                    </span>
                                </div>
                                {isOwner && !row.isNew && !row.isRemoved ? (
                                    <Select
                                        className={classes["members__role"]}
                                        aria-label={`Role of ${row.title}`}
                                        value={row.role}
                                        onChange={event => handleRoleChange(row.key, event.target.value as Role)}
                                        options={ROLE_OPTIONS}
                                        disabled={saveMutation.isPending}
                                    />
                                ) : (
                                    <span className={classes["members__role-text"]}>{row.role}</span>
                                )}
                                {canChange ? (
                                    <Button
                                        type={"button"}
                                        variant={"ghost"}
                                        className={classes["members__action"]}
                                        onClick={() => handleToggleRemove(row)}
                                        disabled={saveMutation.isPending}
                                    >
                                        {actionLabel}
                                    </Button>
                                ) : (
                                    <span />
                                )}
                            </li>
                        );
                    })}
                </ul>

                {errorMessage && <p className={formClasses["form__error"]}>{errorMessage}</p>}

                <div className={formClasses["form__button-list"]}>
                    <Button
                        type={"button"}
                        variant={"primary"}
                        onClick={handleSave}
                        disabled={!hasChanges || saveMutation.isPending}
                    >
                        {saveMutation.isPending ? "Saving..." : "Save"}
                    </Button>
                    <Button type={"button"} variant={"ghost"} onClick={requestClose} disabled={saveMutation.isPending}>
                        Cancel
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
