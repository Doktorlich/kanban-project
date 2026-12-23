import { CreateWorkspaceDto, UpdateWorkspaceDto } from "./workspace.types";
import { prisma } from "../../prisma";
import { ConflictError, ForbiddenError, NotFoundError } from "../../lib/errors";
import { publicUserSelect } from "../../lib/prisma-selects";

interface MembersChanges {
    add: string[];
    roles: { memberId: number; role: "owner" | "member" }[];
    remove: number[];
}

export async function createWorkspace(userId: number, dto: CreateWorkspaceDto) {
    return prisma.workspace.create({
        data: {
            title: dto.title,
            members: {
                create: {
                    userId,
                    role: "owner",
                },
            },
        },
    });
}

export async function getUserWorkspaces(userId: number) {
    return prisma.workspace.findMany({
        where: {
            members: {
                some: {
                    userId,
                },
            },
        },
        include: {
            _count: { select: { boards: true } },
            members: {
                include: { user: { select: { id: true, firstName: true, lastName: true, username: true } } },
            },
        },
    });
}

export async function getWorkspaceById(workspaceId: number) {
    const workspace = await prisma.workspace.findUnique({
        where: {
            id: workspaceId,
        },
    });
    if (!workspace) {
        throw new NotFoundError("Workspace not found");
    }
    return workspace;
}

export async function updateWorkspace(workspaceId: number, dto: UpdateWorkspaceDto) {
    return prisma.workspace.update({
        where: {
            id: workspaceId,
        },
        data: {
            title: dto.title,
        },
    });
}

export async function deleteWorkspace(workspaceId: number) {
    return prisma.workspace.delete({
        where: {
            id: workspaceId,
        },
    });
}

// Участник именно этого воркспейса: чужой memberId даст 404, а не доступ к чужим данным
async function getMemberInWorkspace(workspaceId: number, memberId: number) {
    const member = await prisma.workspaceMember.findFirst({ where: { id: memberId, workspaceId } });
    if (!member) {
        throw new NotFoundError("Member not found");
    }
    return member;
}

// В воркспейсе всегда должен остаться хотя бы один owner, кроме проверяемого участника
async function assertAnotherOwnerExists(workspaceId: number, memberId: number) {
    const otherOwners = await prisma.workspaceMember.count({
        where: { workspaceId, role: "owner", id: { not: memberId } },
    });
    if (otherOwners === 0) {
        throw new ConflictError("Workspace must have at least one owner");
    }
}

export async function getMembers(workspaceId: number) {
    return prisma.workspaceMember.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "asc" },
        include: { user: { select: publicUserSelect } },
    });
}

export async function addMember(workspaceId: number, email: string) {
    const user = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
    });
    if (!user) {
        throw new NotFoundError("User with this email not found");
    }

    const existing = await prisma.workspaceMember.findUnique({
        where: { userId_workspaceId: { userId: user.id, workspaceId } },
    });
    if (existing) {
        throw new ConflictError("User is already a member of this workspace");
    }

    return prisma.workspaceMember.create({
        data: { userId: user.id, workspaceId, role: "member" },
        include: { user: { select: publicUserSelect } },
    });
}

export async function updateMemberRole(workspaceId: number, memberId: number, role: "owner" | "member") {
    const member = await getMemberInWorkspace(workspaceId, memberId);

    if (member.role === "owner" && role !== "owner") {
        await assertAnotherOwnerExists(workspaceId, member.id);
    }

    return prisma.workspaceMember.update({
        where: { id: member.id },
        data: { role },
        include: { user: { select: publicUserSelect } },
    });
}

export async function removeMember(workspaceId: number, memberId: number, actorUserId: number) {
    const member = await getMemberInWorkspace(workspaceId, memberId);
    const actor = await prisma.workspaceMember.findFirst({ where: { workspaceId, userId: actorUserId } });

    // owner убирает кого угодно, member только самого себя
    if (actor?.role !== "owner" && member.userId !== actorUserId) {
        throw new ForbiddenError("You can only remove yourself");
    }
    if (member.role === "owner") {
        await assertAnotherOwnerExists(workspaceId, member.id);
    }

    await prisma.$transaction([
        // Ушедший больше не может быть исполнителем задач этого воркспейса
        prisma.taskOwner.deleteMany({
            where: { userId: member.userId, task: { column: { board: { workspaceId } } } },
        }),
        prisma.workspaceMember.delete({ where: { id: member.id } }),
    ]);
}

// Применяет все правки списка участников разом: либо всё, либо ничего
export async function updateMembers(workspaceId: number, actorUserId: number, changes: MembersChanges) {
    const members = await prisma.workspaceMember.findMany({ where: { workspaceId } });
    const actor = members.find(member => member.userId === actorUserId);
    if (!actor) {
        throw new ForbiddenError("You are not a member of this workspace");
    }

    // member может только покинуть воркспейс: единственная допустимая правка для него это удалить самого себя
    if (actor.role !== "owner") {
        const isOnlyLeaving =
            changes.add.length === 0 &&
            changes.roles.length === 0 &&
            changes.remove.length === 1 &&
            changes.remove[0] === actor.id;
        if (!isOnlyLeaving) {
            throw new ForbiddenError("You can only remove yourself");
        }
    }

    const membersById = new Map(members.map(member => [member.id, member]));
    const removedIds = new Set(changes.remove);
    for (const memberId of [...removedIds, ...changes.roles.map(change => change.memberId)]) {
        if (!membersById.has(memberId)) {
            throw new NotFoundError("Member not found");
        }
    }

    // Проверяем итоговое состояние: в воркспейсе должен остаться хотя бы один owner
    const roleChanges = new Map(changes.roles.map(change => [change.memberId, change.role]));
    const finalOwners = members.filter(
        member => !removedIds.has(member.id) && (roleChanges.get(member.id) ?? member.role) === "owner",
    );
    if (finalOwners.length === 0) {
        throw new ConflictError("Workspace must have at least one owner");
    }

    // Новые участники: email ищем без учёта регистра
    const emails = [...new Set(changes.add.map(email => email.toLowerCase()))];
    const usersToAdd: { id: number }[] = [];
    for (const email of emails) {
        const user = await prisma.user.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
            select: { id: true },
        });
        if (!user) {
            throw new NotFoundError(`User with email ${email} not found`);
        }
        if (members.some(member => member.userId === user.id)) {
            throw new ConflictError(`${email} is already a member of this workspace`);
        }
        usersToAdd.push(user);
    }

    const removedUserIds = members.filter(member => removedIds.has(member.id)).map(member => member.userId);

    await prisma.$transaction([
        // Ушедшие больше не могут быть исполнителями задач этого воркспейса
        prisma.taskOwner.deleteMany({
            where: { userId: { in: removedUserIds }, task: { column: { board: { workspaceId } } } },
        }),
        prisma.workspaceMember.deleteMany({ where: { id: { in: [...removedIds] }, workspaceId } }),
        ...changes.roles
            .filter(
                change => !removedIds.has(change.memberId) && membersById.get(change.memberId)?.role !== change.role,
            )
            .map(change =>
                prisma.workspaceMember.update({ where: { id: change.memberId }, data: { role: change.role } }),
            ),
        prisma.workspaceMember.createMany({
            data: usersToAdd.map(user => ({ userId: user.id, workspaceId, role: "member" })),
        }),
    ]);

    return getMembers(workspaceId);
}
