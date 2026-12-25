import { beforeEach, describe, expect, it, vi } from "vitest";
import { taskSchema } from "@myapp/shared-types";

const mocks = vi.hoisted(() => ({
    columnFindFirst: vi.fn(),
    memberCount: vi.fn(),
    taskFindFirst: vi.fn(),
    taskCreate: vi.fn(),
    taskUpdate: vi.fn(),
}));

// Подменяем Prisma: проверяем, что срок превращается в дату и доезжает до базы
vi.mock("../../prisma", () => ({
    prisma: {
        column: { findFirst: mocks.columnFindFirst },
        workspaceMember: { count: mocks.memberCount },
        task: { findFirst: mocks.taskFindFirst, create: mocks.taskCreate, update: mocks.taskUpdate },
    },
}));

import { createTask, updateTask } from "./task.service";

const BASE_DTO = { title: "Some task", priorityId: 1 };

describe("task due date: validation schema", () => {
    const valid = { ...BASE_DTO };

    it.each(["2026-12-30", "2027-02-28"])("accepts the date %s", dueDate => {
        expect(taskSchema.createTaskSchema.safeParse({ ...valid, dueDate }).success).toBe(true);
    });

    it.each(["30.12.2026", "2026-13-01", "2026-02-30", "tomorrow", "2026-12-30T10:00:00Z", ""])(
        "rejects %j",
        dueDate => {
            expect(taskSchema.createTaskSchema.safeParse({ ...valid, dueDate }).success).toBe(false);
        },
    );

    it("treats the date as optional and nullable", () => {
        expect(taskSchema.createTaskSchema.safeParse(valid).success).toBe(true);
        expect(taskSchema.createTaskSchema.safeParse({ ...valid, dueDate: null }).success).toBe(true);
        expect(taskSchema.updateTaskSchema.safeParse({ dueDate: null }).success).toBe(true);
    });
});

describe("task due date: service", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.columnFindFirst.mockResolvedValue({ board: { workspaceId: 1 } });
        mocks.memberCount.mockResolvedValue(1);
        mocks.taskFindFirst.mockResolvedValue(null);
    });

    it("saves the date at UTC midnight on create", async () => {
        await createTask(10, 100, 5, { ...BASE_DTO, dueDate: "2026-12-30" });

        const data = mocks.taskCreate.mock.calls[0]?.[0].data;
        expect(data.dueDate).toEqual(new Date("2026-12-30T00:00:00.000Z"));
    });

    it("creates a task without a due date", async () => {
        await createTask(10, 100, 5, BASE_DTO);

        const data = mocks.taskCreate.mock.calls[0]?.[0].data;
        expect(data.dueDate).toBeUndefined();
    });

    it("updates the due date", async () => {
        await updateTask(10, 50, { dueDate: "2027-01-15" });

        const data = mocks.taskUpdate.mock.calls[0]?.[0].data;
        expect(data.dueDate).toEqual(new Date("2027-01-15T00:00:00.000Z"));
    });

    it("clears the due date when null is passed", async () => {
        await updateTask(10, 50, { dueDate: null });

        const data = mocks.taskUpdate.mock.calls[0]?.[0].data;
        expect(data.dueDate).toBeNull();
    });

    it("keeps the due date when it is not passed", async () => {
        await updateTask(10, 50, { title: "Renamed" });

        const data = mocks.taskUpdate.mock.calls[0]?.[0].data;
        expect(data.dueDate).toBeUndefined();
    });
});
