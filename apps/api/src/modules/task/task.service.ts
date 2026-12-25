import { prisma } from "../../prisma";
import { CreateTaskDto, ReorderTasksDto, UpdateTaskDto } from "./task.types";
import { publicUserSelect } from "../../lib/prisma-selects";
import { BadRequestError, NotFoundError } from "../../lib/errors";

export async function createTask(boardId: number, columnId: number, creatorId: number, dto: CreateTaskDto) {
    // Колонка должна принадлежать доске из адреса: иначе можно создать задачу в чужом воркспейсе
    const column = await prisma.column.findFirst({
        where: { id: columnId, boardId },
        select: { board: { select: { workspaceId: true } } },
    });
    if (!column) {
        throw new NotFoundError("Column not found");
    }

    const ownerIds = [...new Set(dto.ownerIds ?? [creatorId])];
    await assertWorkspaceMembers(column.board.workspaceId, ownerIds);

    const lastTask = await prisma.task.findFirst({
        where: { columnId },
        orderBy: { position: "desc" },
    });
    const nextPosition = lastTask ? lastTask.position + 1 : 0;
    return prisma.task.create({
        data: {
            columnId,
            title: dto.title,
            description: dto.description,
            position: nextPosition,
            priorityId: dto.priorityId,
            dueDate: parseDueDate(dto.dueDate),
            owners: {
                create: ownerIds.map(userId => ({ userId })),
            },
        },
        include: {
            owners: { include: { user: { select: publicUserSelect } } },
            priority: true,
        },
    });
}

// "2026-12-30" -> дата без времени (UTC); null сбрасывает срок, undefined оставляет как есть
function parseDueDate(value: string | null | undefined) {
    if (value === undefined || value === null) return value;
    return new Date(`${value}T00:00:00.000Z`);
}

export async function getTasks(columnId: number) {
    return prisma.task.findMany({
        where: {
            columnId,
        },
    });
}

export async function getTaskById(boardId: number, taskId: number) {
    const task = await prisma.task.findUnique({
        where: {
            id: taskId,
            column: { boardId },
        },
        include: {
            owners: { include: { user: { select: publicUserSelect } } },
            priority: true,
        },
    });
    if (!task) {
        throw new NotFoundError("Task not found");
    }
    return { ...task, owners: task.owners.map(o => o.user) };
}

export async function updateTask(boardId: number, taskId: number, dto: UpdateTaskDto) {
    const ownerIds = dto.ownerIds ? [...new Set(dto.ownerIds)] : undefined;
    if (ownerIds) {
        const board = await prisma.board.findUnique({ where: { id: boardId }, select: { workspaceId: true } });
        if (!board) {
            throw new NotFoundError("Board not found");
        }
        await assertWorkspaceMembers(board.workspaceId, ownerIds);
    }

    return prisma.task.update({
        where: {
            id: taskId,
            column: { boardId },
        },
        data: {
            title: dto.title,
            description: dto.description,
            position: dto.position,
            priorityId: dto.priorityId,
            dueDate: parseDueDate(dto.dueDate),
            // Список исполнителей заменяется целиком: сначала удаляем прежних, потом создаём новых (одной операцией)
            owners: ownerIds ? { deleteMany: {}, create: ownerIds.map(userId => ({ userId })) } : undefined,
        },
    });
}

export async function deleteTask(boardId: number, taskId: number) {
    return prisma.task.delete({
        where: {
            id: taskId,
            column: { boardId },
        },
    });
}

export async function reorderTasks(boardId: number, dto: ReorderTasksDto) {
    const columnIds = dto.columns.map(c => c.columnId);
    const taskIds = dto.columns.flatMap(c => c.taskIds);

    if (new Set(columnIds).size !== columnIds.length) {
        throw new BadRequestError("Duplicate column ids");
    }
    if (new Set(taskIds).size !== taskIds.length) {
        throw new BadRequestError("Duplicate task ids");
    }

    const columnCount = await prisma.column.count({
        where: {
            id: { in: columnIds },
            boardId,
        },
    });
    if (columnCount !== columnIds.length) {
        throw new NotFoundError("Column not found");
    }

    const tasks = await prisma.task.findMany({
        where: { id: { in: taskIds }, column: { boardId } },
        select: { id: true, updatedAt: true },
    });
    if (tasks.length !== taskIds.length) {
        throw new NotFoundError("Task not found");
    }

    const updatedAtById = new Map(tasks.map(t => [t.id, t.updatedAt]));

    await prisma.$transaction(
        dto.columns.flatMap(({ columnId, taskIds: ids }) =>
            ids.map((id, index) =>
                prisma.task.update({
                    where: { id },
                    data: { columnId, position: index, updatedAt: updatedAtById.get(id) },
                }),
            ),
        ),
    );
}

async function assertWorkspaceMembers(workspaceId: number, userIds: number[]) {
    const count = await prisma.workspaceMember.count({ where: { workspaceId, userId: { in: userIds } } });
    if (count !== userIds.length) {
        throw new BadRequestError("Assignees must be workspace members");
    }
}
