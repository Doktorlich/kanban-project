import { prisma } from "../../prisma";
import { NotFoundError } from "../../lib/errors";
import { CreateColumnDto, UpdateColumnDto } from "./column.types";

export async function createColumn(boardId: number, dto: CreateColumnDto) {
    const lastColumn = await prisma.column.findFirst({
        where: { boardId },
        orderBy: { position: "desc" },
    });
    const nextPosition = lastColumn ? lastColumn.position + 1 : 0;
    return prisma.column.create({
        data: {
            boardId,
            title: dto.title,
            position: nextPosition,
        },
    });
}

export async function getColumns(boardId: number) {
    const columns = await prisma.column.findMany({
        where: { boardId },
        include: {
            tasks: {
                orderBy: { position: "asc" },
                include: {
                    owners: {
                        include: {
                            user: {
                                select: {
                                    id: true,
                                    username: true,
                                    firstName: true,
                                    lastName: true,
                                    avatarUrl: true,
                                },
                            },
                        },
                    },
                    priority: true,
                },
            },
        },
        orderBy: { position: "asc" },
    });

    return columns.map(column => ({
        ...column,
        tasks: column.tasks.map(task => ({
            ...task,
            owners: task.owners.map(o => o.user),
        })),
    }));
}
export async function getColumnById(boardId: number, columnId: number) {
    const column = await prisma.column.findUnique({ where: { id: columnId, boardId } });
    if (!column) {
        throw new NotFoundError("Column not found");
    }
    return column;
}

export async function updateColumn(boardId: number, columnId: number, dto: UpdateColumnDto) {
    return prisma.column.update({
        where: { id: columnId, boardId },
        data: {
            title: dto.title,
            position: dto.position,
        },
    });
}
export async function deleteColumn(boardId: number, columnId: number) {
    return prisma.column.delete({
        where: { id: columnId, boardId },
    });
}
