import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    columnFindFirst: vi.fn(),
    columnFindMany: vi.fn(),
    columnDelete: vi.fn(),
    columnCreateMany: vi.fn(),
    taskFindMany: vi.fn(),
    taskFindFirst: vi.fn(),
    taskUpdate: vi.fn(),
    transaction: vi.fn(),
}));

// Подменяем Prisma: проверяем правила переноса задач и стандартных колонок, а не базу
vi.mock("../../prisma", () => ({
    prisma: {
        column: {
            findFirst: mocks.columnFindFirst,
            findMany: mocks.columnFindMany,
            delete: mocks.columnDelete,
            createMany: mocks.columnCreateMany,
        },
        task: { findMany: mocks.taskFindMany, findFirst: mocks.taskFindFirst, update: mocks.taskUpdate },
        $transaction: mocks.transaction,
    },
}));

import { createDefaultColumns, deleteColumn } from "./column.service";
import { NotFoundError } from "../../lib/errors";

const BOARD_ID = 1;
const COLUMN_ID = 10;
const TARGET = { id: 20, boardId: BOARD_ID, title: "To do", position: 0 };

describe("deleteColumn", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.transaction.mockResolvedValue([]);
    });

    it("returns 404 when the column is not on this board", async () => {
        mocks.columnFindFirst.mockResolvedValueOnce(null);

        await expect(deleteColumn(BOARD_ID, COLUMN_ID)).rejects.toBeInstanceOf(NotFoundError);

        expect(mocks.columnFindFirst).toHaveBeenCalledWith(
            expect.objectContaining({ where: { id: COLUMN_ID, boardId: BOARD_ID } }),
        );
        expect(mocks.columnDelete).not.toHaveBeenCalled();
    });

    it("just deletes an empty column", async () => {
        mocks.columnFindFirst.mockResolvedValueOnce({ id: COLUMN_ID, _count: { tasks: 0 } });
        mocks.columnFindFirst.mockResolvedValueOnce(TARGET);

        await deleteColumn(BOARD_ID, COLUMN_ID);

        expect(mocks.columnDelete).toHaveBeenCalledWith({ where: { id: COLUMN_ID } });
        expect(mocks.taskUpdate).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("moves tasks to the first remaining column instead of deleting them", async () => {
        mocks.columnFindFirst.mockResolvedValueOnce({ id: COLUMN_ID, _count: { tasks: 2 } });
        mocks.columnFindFirst.mockResolvedValueOnce(TARGET);
        mocks.taskFindMany.mockResolvedValue([{ id: 101 }, { id: 102 }]);
        mocks.taskFindFirst.mockResolvedValue({ position: 4 });

        await deleteColumn(BOARD_ID, COLUMN_ID);

        // Первая из оставшихся колонок: по возрастанию позиции, без самой удаляемой
        expect(mocks.columnFindFirst).toHaveBeenNthCalledWith(2, {
            where: { boardId: BOARD_ID, id: { not: COLUMN_ID } },
            orderBy: { position: "asc" },
        });
        // Задачи встают в конец целевой колонки, сохраняя свой порядок
        expect(mocks.taskUpdate).toHaveBeenNthCalledWith(1, {
            where: { id: 101 },
            data: { columnId: TARGET.id, position: 5 },
        });
        expect(mocks.taskUpdate).toHaveBeenNthCalledWith(2, {
            where: { id: 102 },
            data: { columnId: TARGET.id, position: 6 },
        });
        expect(mocks.columnDelete).toHaveBeenCalledWith({ where: { id: COLUMN_ID } });
        expect(mocks.transaction).toHaveBeenCalledTimes(1);
    });

    it("starts from position 0 when the target column is empty", async () => {
        mocks.columnFindFirst.mockResolvedValueOnce({ id: COLUMN_ID, _count: { tasks: 1 } });
        mocks.columnFindFirst.mockResolvedValueOnce(TARGET);
        mocks.taskFindMany.mockResolvedValue([{ id: 101 }]);
        mocks.taskFindFirst.mockResolvedValue(null);

        await deleteColumn(BOARD_ID, COLUMN_ID);

        expect(mocks.taskUpdate).toHaveBeenCalledWith({
            where: { id: 101 },
            data: { columnId: TARGET.id, position: 0 },
        });
    });

    it("deletes the only column together with its tasks (there is nowhere to move them)", async () => {
        mocks.columnFindFirst.mockResolvedValueOnce({ id: COLUMN_ID, _count: { tasks: 3 } });
        mocks.columnFindFirst.mockResolvedValueOnce(null);

        await deleteColumn(BOARD_ID, COLUMN_ID);

        expect(mocks.columnDelete).toHaveBeenCalledWith({ where: { id: COLUMN_ID } });
        expect(mocks.taskUpdate).not.toHaveBeenCalled();
        expect(mocks.transaction).not.toHaveBeenCalled();
    });
});

describe("createDefaultColumns", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.columnFindMany.mockResolvedValue([]);
    });

    it("creates the standard set starting from position 0 on an empty board", async () => {
        mocks.columnFindFirst.mockResolvedValue(null);

        await createDefaultColumns(BOARD_ID);

        expect(mocks.columnCreateMany).toHaveBeenCalledWith({
            data: [
                { boardId: BOARD_ID, title: "To do", position: 0 },
                { boardId: BOARD_ID, title: "In progress", position: 1 },
                { boardId: BOARD_ID, title: "Done", position: 2 },
            ],
        });
    });

    it("appends the set after the existing columns", async () => {
        mocks.columnFindFirst.mockResolvedValue({ position: 4 });

        await createDefaultColumns(BOARD_ID);

        expect(mocks.columnCreateMany).toHaveBeenCalledWith({
            data: [
                { boardId: BOARD_ID, title: "To do", position: 5 },
                { boardId: BOARD_ID, title: "In progress", position: 6 },
                { boardId: BOARD_ID, title: "Done", position: 7 },
            ],
        });
    });
});
