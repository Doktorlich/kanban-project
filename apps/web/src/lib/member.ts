import { apiFetch } from "./api";
import type { WorkspaceMember } from "@myapp/shared-types";

export const memberKeys = {
    list: (workspaceId: number) => ["member", "workspace", workspaceId] as const,
};

export function getMembers(workspaceId: number) {
    return apiFetch<WorkspaceMember[]>(`/workspaces/${workspaceId}/members`, {
        method: "GET",
    });
}

export function addMember(workspaceId: number, email: string) {
    return apiFetch<WorkspaceMember>(`/workspaces/${workspaceId}/members`, {
        method: "POST",
        body: JSON.stringify({ email }),
    });
}

export function updateMemberRole(workspaceId: number, memberId: number, role: "owner" | "member") {
    return apiFetch<WorkspaceMember>(`/workspaces/${workspaceId}/members/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
    });
}

export function removeMember(workspaceId: number, memberId: number) {
    return apiFetch<void>(`/workspaces/${workspaceId}/members/${memberId}`, {
        method: "DELETE",
    });
}
