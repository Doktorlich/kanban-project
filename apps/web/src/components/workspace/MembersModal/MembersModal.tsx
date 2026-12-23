"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { memberSchema, type WorkspaceMember } from "@myapp/shared-types";
import Modal from "@/components/ui/Modal/Modal";
import Button from "@/components/ui/Button/Button";
import InputLabel from "@/components/ui/InputLabel/InputLabel";
import Select from "@/components/ui/Select/Select";
import ConfirmModal from "@/components/ui/ConfirmModal/ConfirmModal";
import EntityAvatar from "@/components/ui/EntityAvatar/EntityAvatar";
import formClasses from "@/components/ui/Modal/ModalForm.module.scss";
import classes from "./MembersModal.module.scss";
import { addMember, getMembers, memberKeys, removeMember, updateMemberRole } from "@/lib/member";
import { workspaceKeys } from "@/lib/workspace";

const ROLE_OPTIONS = [
    { value: "member", label: "Member" },
    { value: "owner", label: "Owner" },
];

interface MembersModalProps {
    workspaceId: number;
    currentUserId?: number;
    onClose: () => void;
}

export default function MembersModal({ workspaceId, currentUserId, onClose }: MembersModalProps) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [memberToRemove, setMemberToRemove] = useState<WorkspaceMember | null>(null);

    const queryMembers = useQuery({
        queryKey: memberKeys.list(workspaceId),
        queryFn: () => getMembers(workspaceId),
    });
    const members = queryMembers.data ?? [];
    const isOwner = members.find(member => member.user.id === currentUserId)?.role === "owner";

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm({ resolver: zodResolver(memberSchema.addMemberSchema) });

    // Состав участников виден и в карточках воркспейсов, поэтому обновляем оба кэша
    function refreshMembers() {
        queryClient.invalidateQueries({ queryKey: memberKeys.list(workspaceId) });
        queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
    }

    const addMemberMutation = useMutation({
        mutationFn: (payload: { email: string }) => addMember(workspaceId, payload.email),
        onSuccess: () => {
            reset();
            refreshMembers();
        },
    });

    const changeRoleMutation = useMutation({
        mutationFn: ({ member, role }: { member: WorkspaceMember; role: "owner" | "member" }) =>
            updateMemberRole(workspaceId, member.id, role),
        onSuccess: refreshMembers,
    });

    const removeMemberMutation = useMutation({
        mutationFn: (member: WorkspaceMember) => removeMember(workspaceId, member.id),
        onSuccess: (_data, member) => {
            setMemberToRemove(null);
            refreshMembers();
            // Вышли из воркспейса сами: доступа к нему больше нет
            if (member.user.id === currentUserId) {
                router.push("/workspaces");
            }
        },
    });

    const isBusy = addMemberMutation.isPending || changeRoleMutation.isPending || removeMemberMutation.isPending;
    const errorMessage = addMemberMutation.error?.message ?? changeRoleMutation.error?.message;
    const isRemovingSelf = memberToRemove?.user.id === currentUserId;

    return (
        <Modal onClose={onClose}>
            {memberToRemove && (
                <ConfirmModal
                    title={isRemovingSelf ? "Leave workspace" : "Remove member"}
                    message={
                        isRemovingSelf
                            ? "You will lose access to this workspace."
                            : `Remove ${memberToRemove.user.username} from this workspace?`
                    }
                    onConfirm={() => removeMemberMutation.mutate(memberToRemove)}
                    onClose={() => {
                        removeMemberMutation.reset();
                        setMemberToRemove(null);
                    }}
                    isPending={removeMemberMutation.isPending}
                    errorMessage={removeMemberMutation.error?.message}
                />
            )}

            <div className={formClasses.form}>
                <h3 className={formClasses["form__title"]}>Workspace members</h3>

                {isOwner && (
                    <form
                        className={classes["members__add"]}
                        onSubmit={handleSubmit(data => addMemberMutation.mutate(data))}
                    >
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
                        <Button type={"submit"} variant={"primary"} disabled={isBusy}>
                            Add
                        </Button>
                    </form>
                )}
                {errors.email && <p className={formClasses["form__error"]}>{errors.email.message}</p>}
                {errorMessage && <p className={formClasses["form__error"]}>{errorMessage}</p>}

                {queryMembers.isPending && <p className={formClasses["form__message"]}>Loading...</p>}
                {queryMembers.isError && <p className={formClasses["form__error"]}>{queryMembers.error.message}</p>}

                <ul className={classes["members__list"]}>
                    {members.map(member => {
                        const isSelf = member.user.id === currentUserId;
                        return (
                            <li key={member.id} className={classes["members__item"]}>
                                <EntityAvatar str={member.user.username} variant={"user"} />
                                <div className={classes["members__info"]}>
                                    <span className={classes["members__name"]}>
                                        {member.user.username}
                                        {isSelf && " (you)"}
                                    </span>
                                    <span className={classes["members__full-name"]}>
                                        {member.user.firstName} {member.user.lastName}
                                    </span>
                                </div>
                                {isOwner ? (
                                    <Select
                                        className={classes["members__role"]}
                                        aria-label={`Role of ${member.user.username}`}
                                        value={member.role}
                                        onChange={event =>
                                            changeRoleMutation.mutate({
                                                member,
                                                role: event.target.value as "owner" | "member",
                                            })
                                        }
                                        options={ROLE_OPTIONS}
                                        disabled={isBusy}
                                    />
                                ) : (
                                    <span className={classes["members__role-text"]}>{member.role}</span>
                                )}
                                {(isOwner || isSelf) && (
                                    <Button
                                        type={"button"}
                                        variant={"ghost"}
                                        className={classes["members__action"]}
                                        onClick={() => setMemberToRemove(member)}
                                        disabled={isBusy}
                                    >
                                        {isSelf ? "Leave" : "Remove"}
                                    </Button>
                                )}
                            </li>
                        );
                    })}
                </ul>

                <div className={formClasses["form__button-list"]}>
                    <Button type={"button"} variant={"ghost"} onClick={onClose}>
                        Close
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
