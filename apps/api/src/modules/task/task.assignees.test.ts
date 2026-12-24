import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    columnFindFirst: vi.fn(),
    boardFindUnique: vi.fn(),
    memberCount: vi.fn(),
    taskFindFirst: vi.fn(),
    taskCreate: vi.fn(),
    taskUpdate: vi.fn(),
}));

// Подменяем Prisma: тестируем правила назначения исполнителей, а не базу
vi.mock("../../prisma", () => ({
    prisma: {
        column: { findFirst: mocks.columnFindFirst },
        board: { findUnique: mocks.boardFindUnique },
        workspaceMember: { count: mocks.memberCount },
        task: { findFirst: mocks.taskFindFirst, create: mocks.taskCreate, update: mocks.taskUpdate },
    },
}));

import { createTask, updateTask } from "./task.service";
import { BadRequestError, NotFoundError } from "../../lib/errors";

const WORKSPACE_ID = 1;
const BOARD_ID = 10;
const COLUMN_ID = 100;
const CREATOR_ID = 5;
const BASE_DTO = { title: "Some task", priorityId: 1 };

describe("createTask assignees", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.columnFindFirst.mockResolvedValue({ board: { workspaceId: WORKSPACE_ID } });
        mocks.memberCount.mockResolvedValue(1);
        mocks.taskFindFirst.mockResolvedValue(null);
    });

    it("rejects a column that does not belong to the board from the URL", async () => {
        mocks.columnFindFirst.mockResolvedValue(null);

        await expect(createTask(BOARD_ID, COLUMN_ID, CREATOR_ID, BASE_DTO)).rejects.toBeInstanceOf(NotFoundError);

        expect(mocks.columnFindFirst).toHaveBeenCalledWith(
            expect.objectContaining({ where: { id: COLUMN_ID, boardId: BOARD_ID } }),
        );
        expect(mocks.taskCreate).not.toHaveBeenCalled();
    });

    it("assigns the creator when no assignees are passed", async () => {
        await createTask(BOARD_ID, COLUMN_ID, CREATOR_ID, BASE_DTO);

        expect(mocks.taskCreate).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({ owners: { create: [{ userId: CREATOR_ID }] } }),
            }),
        );
    });

    it("assigns the passed users and removes duplicates", async () => {
        mocks.memberCount.mockResolvedValue(2);

        await createTask(BOARD_ID, COLUMN_ID, CREATOR_ID, { ...BASE_DTO, ownerIds: [7, 8, 7] });

        expect(mocks.memberCount).toHaveBeenCalledWith({
            where: { workspaceId: WORKSPACE_ID, userId: { in: [7, 8] } },
        });
        expect(mocks.taskCreate).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({ owners: { create: [{ userId: 7 }, { userId: 8 }] } }),
            }),
        );
    });

    it("rejects assignees who are not workspace members", async () => {
        mocks.memberCount.mockResolvedValue(1); // из двух запрошенных состоит в воркспейсе один

        await expect(
            createTask(BOARD_ID, COLUMN_ID, CREATOR_ID, { ...BASE_DTO, ownerIds: [7, 999] }),
        ).rejects.toBeInstanceOf(BadRequestError);

        expect(mocks.taskCreate).not.toHaveBeenCalled();
    });
});

describe("updateTask assignees", () => {
    const TASK_ID = 50;

    beforeEach(() => {
        vi.resetAllMocks();
        mocks.boardFindUnique.mockResolvedValue({ workspaceId: WORKSPACE_ID });
        mocks.memberCount.mockResolvedValue(2);
    });

    it("does not touch assignees when ownerIds is not passed", async () => {
        await updateTask(BOARD_ID, TASK_ID, { title: "New title" });

        expect(mocks.memberCount).not.toHaveBeenCalled();
        expect(mocks.taskUpdate).toHaveBeenCalledWith(
            expect.objectContaining({ data: expect.objectContaining({ owners: undefined }) }),
        );
    });

    it("replaces the whole list of assignees", async () => {
        await updateTask(BOARD_ID, TASK_ID, { ownerIds: [7, 8] });

        expect(mocks.taskUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    owners: { deleteMany: {}, create: [{ userId: 7 }, { userId: 8 }] },
                }),
            }),
        );
    });

    it("allows clearing all assignees", async () => {
        mocks.memberCount.mockResolvedValue(0);

        await updateTask(BOARD_ID, TASK_ID, { ownerIds: [] });

        expect(mocks.taskUpdate).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({ owners: { deleteMany: {}, create: [] } }),
            }),
        );
    });

    it("rejects assignees who are not workspace members and changes nothing", async () => {
        mocks.memberCount.mockResolvedValue(1);

        await expect(updateTask(BOARD_ID, TASK_ID, { ownerIds: [7, 999] })).rejects.toBeInstanceOf(BadRequestError);

        expect(mocks.taskUpdate).not.toHaveBeenCalled();
    });

    it("returns 404 when the board does not exist", async () => {
        mocks.boardFindUnique.mockResolvedValue(null);

        await expect(updateTask(BOARD_ID, TASK_ID, { ownerIds: [7] })).rejects.toBeInstanceOf(NotFoundError);
    });
});
