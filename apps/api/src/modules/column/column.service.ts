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
    const column = await prisma.column.findFirst({
        where: { id: columnId, boardId },
        include: { _count: { select: { tasks: true } } },
    });
    if (!column) {
        throw new NotFoundError("Column not found");
    }

    // Задачи не удаляются вместе с колонкой: они переезжают в первую из оставшихся колонок
    const target = await prisma.column.findFirst({
        where: { boardId, id: { not: columnId } },
        orderBy: { position: "asc" },
    });

    // Переносить некуда (это единственная колонка) или нечего: просто удаляем колонку
    if (!target || column._count.tasks === 0) {
        await prisma.column.delete({ where: { id: columnId } });
        return;
    }

    const tasks = await prisma.task.findMany({
        where: { columnId },
        orderBy: { position: "asc" },
        select: { id: true },
    });
    const lastTask = await prisma.task.findFirst({
        where: { columnId: target.id },
        orderBy: { position: "desc" },
        select: { position: true },
    });
    const startPosition = lastTask ? lastTask.position + 1 : 0;

    // Перенос и удаление колонки одной транзакцией: не получится потерять задачи на полпути
    await prisma.$transaction([
        ...tasks.map((task, index) =>
            prisma.task.update({
                where: { id: task.id },
                data: { columnId: target.id, position: startPosition + index },
            }),
        ),
        prisma.column.delete({ where: { id: columnId } }),
    ]);
}

const DEFAULT_COLUMN_TITLES = ["To do", "In progress", "Done"];

// Стандартный набор колонок для канбан-доски: добавляется в конец, существующие колонки не трогает
export async function createDefaultColumns(boardId: number) {
    const lastColumn = await prisma.column.findFirst({
        where: { boardId },
        orderBy: { position: "desc" },
    });
    const startPosition = lastColumn ? lastColumn.position + 1 : 0;

    await prisma.column.createMany({
        data: DEFAULT_COLUMN_TITLES.map((title, index) => ({ boardId, title, position: startPosition + index })),
    });
    return getColumns(boardId);
}
