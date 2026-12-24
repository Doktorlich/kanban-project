import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    memberFindMany: vi.fn(),
    memberDeleteMany: vi.fn(),
    memberUpdate: vi.fn(),
    memberCreateMany: vi.fn(),
    userFindFirst: vi.fn(),
    taskOwnerDeleteMany: vi.fn(),
    transaction: vi.fn(),
}));

// Подменяем Prisma: тестируем правила, а не базу
vi.mock("../../prisma", () => ({
    prisma: {
        workspaceMember: {
            findMany: mocks.memberFindMany,
            deleteMany: mocks.memberDeleteMany,
            update: mocks.memberUpdate,
            createMany: mocks.memberCreateMany,
        },
        user: { findFirst: mocks.userFindFirst },
        taskOwner: { deleteMany: mocks.taskOwnerDeleteMany },
        $transaction: mocks.transaction,
    },
}));

import { updateMembers } from "./workspace.service";
import { ConflictError, ForbiddenError, NotFoundError } from "../../lib/errors";

const WORKSPACE_ID = 1;

// userId отличается от id участника, чтобы тесты не путали эти два числа
const OWNER = { id: 1, userId: 10, workspaceId: WORKSPACE_ID, role: "owner" };
const SECOND_OWNER = { id: 2, userId: 20, workspaceId: WORKSPACE_ID, role: "owner" };
const MEMBER = { id: 3, userId: 30, workspaceId: WORKSPACE_ID, role: "member" };

type MembersChanges = Parameters<typeof updateMembers>[2];

const NO_CHANGES: MembersChanges = { add: [], roles: [], remove: [] };

// Запускает updateMembers и возвращает брошенную ошибку (или undefined, если всё прошло)
async function getError(userId: number, changes: Partial<MembersChanges>) {
    try {
        await updateMembers(WORKSPACE_ID, userId, { ...NO_CHANGES, ...changes });
    } catch (error) {
        return error;
    }
    return undefined;
}

describe("updateMembers", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.memberFindMany.mockResolvedValue([OWNER, SECOND_OWNER, MEMBER]);
        mocks.transaction.mockResolvedValue([]);
    });

    describe("permissions", () => {
        it("rejects a user who is not a workspace member", async () => {
            const error = await getError(999, { remove: [MEMBER.id] });

            expect(error).toBeInstanceOf(ForbiddenError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it.each<[string, Partial<MembersChanges>]>([
            ["add members", { add: ["new@example.com"] }],
            ["change roles", { roles: [{ memberId: MEMBER.id, role: "owner" }] }],
            ["remove other members", { remove: [SECOND_OWNER.id] }],
            ["remove themselves along with others", { remove: [MEMBER.id, SECOND_OWNER.id] }],
        ])("a member cannot %s", async (_title, changes) => {
            const error = await getError(MEMBER.userId, changes);

            expect(error).toBeInstanceOf(ForbiddenError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it("a member can leave the workspace", async () => {
            const error = await getError(MEMBER.userId, { remove: [MEMBER.id] });

            expect(error).toBeUndefined();
            expect(mocks.memberDeleteMany).toHaveBeenCalledWith({
                where: { id: { in: [MEMBER.id] }, workspaceId: WORKSPACE_ID },
            });
        });
    });

    describe("members of another workspace", () => {
        it("a foreign memberId in roles returns 404", async () => {
            const error = await getError(OWNER.userId, { roles: [{ memberId: 999, role: "owner" }] });

            expect(error).toBeInstanceOf(NotFoundError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it("a foreign memberId in remove returns 404", async () => {
            const error = await getError(OWNER.userId, { remove: [999] });

            expect(error).toBeInstanceOf(NotFoundError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });
    });

    describe("last owner", () => {
        beforeEach(() => {
            mocks.memberFindMany.mockResolvedValue([OWNER, MEMBER]);
        });

        it("the only owner cannot be demoted", async () => {
            const error = await getError(OWNER.userId, { roles: [{ memberId: OWNER.id, role: "member" }] });

            expect(error).toBeInstanceOf(ConflictError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it("the only owner cannot leave", async () => {
            const error = await getError(OWNER.userId, { remove: [OWNER.id] });

            expect(error).toBeInstanceOf(ConflictError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it("ownership can be transferred: promote another member and leave in one request", async () => {
            const error = await getError(OWNER.userId, {
                roles: [{ memberId: MEMBER.id, role: "owner" }],
                remove: [OWNER.id],
            });

            expect(error).toBeUndefined();
            expect(mocks.memberUpdate).toHaveBeenCalledWith({ where: { id: MEMBER.id }, data: { role: "owner" } });
            expect(mocks.memberDeleteMany).toHaveBeenCalledWith({
                where: { id: { in: [OWNER.id] }, workspaceId: WORKSPACE_ID },
            });
        });

        it("promoting one member and demoting another in one request is allowed", async () => {
            mocks.memberFindMany.mockResolvedValue([OWNER, SECOND_OWNER, MEMBER]);

            const error = await getError(OWNER.userId, {
                roles: [
                    { memberId: MEMBER.id, role: "owner" },
                    { memberId: OWNER.id, role: "member" },
                    { memberId: SECOND_OWNER.id, role: "member" },
                ],
            });

            expect(error).toBeUndefined();
            expect(mocks.memberUpdate).toHaveBeenCalledTimes(3);
        });

        it("demoting every owner without a replacement is rejected", async () => {
            mocks.memberFindMany.mockResolvedValue([OWNER, SECOND_OWNER, MEMBER]);

            const error = await getError(OWNER.userId, {
                roles: [
                    { memberId: OWNER.id, role: "member" },
                    { memberId: SECOND_OWNER.id, role: "member" },
                ],
            });

            expect(error).toBeInstanceOf(ConflictError);
        });
    });

    describe("adding by email", () => {
        it("an unknown email returns 404 and applies nothing", async () => {
            mocks.userFindFirst.mockResolvedValue(null);

            const error = await getError(OWNER.userId, { add: ["nobody@example.com"] });

            expect(error).toBeInstanceOf(NotFoundError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it("a user who is already a member returns 409", async () => {
            mocks.userFindFirst.mockResolvedValue({ id: MEMBER.userId });

            const error = await getError(OWNER.userId, { add: ["member@example.com"] });

            expect(error).toBeInstanceOf(ConflictError);
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it("an error in one email cancels the other changes too", async () => {
            mocks.userFindFirst.mockResolvedValue(null);

            const error = await getError(OWNER.userId, {
                add: ["nobody@example.com"],
                roles: [{ memberId: MEMBER.id, role: "owner" }],
            });

            expect(error).toBeInstanceOf(NotFoundError);
            expect(mocks.memberUpdate).not.toHaveBeenCalled();
            expect(mocks.transaction).not.toHaveBeenCalled();
        });

        it("looks up the email case-insensitively and adds with the member role", async () => {
            mocks.userFindFirst.mockResolvedValue({ id: 40 });

            const error = await getError(OWNER.userId, { add: ["New@Example.COM"] });

            expect(error).toBeUndefined();
            expect(mocks.userFindFirst).toHaveBeenCalledWith({
                where: { email: { equals: "new@example.com", mode: "insensitive" } },
                select: { id: true },
            });
            expect(mocks.memberCreateMany).toHaveBeenCalledWith({
                data: [{ userId: 40, workspaceId: WORKSPACE_ID, role: "member" }],
            });
        });

        it("duplicate emails in the list are looked up once", async () => {
            mocks.userFindFirst.mockResolvedValue({ id: 40 });

            await getError(OWNER.userId, { add: ["new@example.com", "NEW@example.com"] });

            expect(mocks.userFindFirst).toHaveBeenCalledTimes(1);
        });
    });

    describe("removal and roles", () => {
        it("removes the leaving member from task assignees of this workspace", async () => {
            await getError(OWNER.userId, { remove: [MEMBER.id] });

            expect(mocks.taskOwnerDeleteMany).toHaveBeenCalledWith({
                where: { userId: { in: [MEMBER.userId] }, task: { column: { board: { workspaceId: WORKSPACE_ID } } } },
            });
        });

        it("ignores a role change for a member who is being removed", async () => {
            const error = await getError(OWNER.userId, {
                roles: [{ memberId: MEMBER.id, role: "owner" }],
                remove: [MEMBER.id],
            });

            expect(error).toBeUndefined();
            expect(mocks.memberUpdate).not.toHaveBeenCalled();
        });

        it("does not update a role that has not changed", async () => {
            await getError(OWNER.userId, { roles: [{ memberId: MEMBER.id, role: "member" }] });

            expect(mocks.memberUpdate).not.toHaveBeenCalled();
        });

        it("applies all changes in a single transaction", async () => {
            mocks.userFindFirst.mockResolvedValue({ id: 40 });

            await getError(OWNER.userId, {
                add: ["new@example.com"],
                roles: [{ memberId: MEMBER.id, role: "owner" }],
                remove: [SECOND_OWNER.id],
            });

            expect(mocks.transaction).toHaveBeenCalledTimes(1);
        });
    });
});
