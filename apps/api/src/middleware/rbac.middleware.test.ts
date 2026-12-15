import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";

// vi.mock поднимается выше импортов, поэтому заглушки создаём через vi.hoisted
const mocks = vi.hoisted(() => ({
    findBoard: vi.fn(),
    findMember: vi.fn(),
}));

// Подменяем модуль с настоящим Prisma: база и переменные окружения в тестах не нужны
vi.mock("../prisma", () => ({
    prisma: {
        board: { findUnique: mocks.findBoard },
        workspaceMember: { findFirst: mocks.findMember },
    },
}));

import { requireRole } from "./rbac.middleware";
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from "../lib/errors";

type FakeReq = { userId?: number; params: Record<string, string> };

// Запускает middleware с поддельными req/res/next. Ошибку, которую он бросил (её потом превратит в ответ errorHandler),
// возвращает как error; если он пропустил запрос дальше, error будет undefined, а next вызван.
async function callMiddleware(resourceType: "workspace" | "board", allowedRoles: string[], req: FakeReq) {
    const res = {} as Response; // сам middleware ничего не отвечает
    const next = vi.fn();
    let error: unknown;

    try {
        await requireRole(resourceType, allowedRoles)(
            req as unknown as Request,
            res,
            next as unknown as NextFunction,
        );
    } catch (thrown) {
        error = thrown;
    }

    return { error, next };
}

function expectError(error: unknown, errorClass: new (message?: string) => Error, message: string) {
    expect(error).toBeInstanceOf(errorClass);
    expect((error as Error).message).toBe(message);
}

describe("requireRole", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    describe("resourceType: board", () => {
        it("throws 401 when the user is not authenticated", async () => {
            const { error, next } = await callMiddleware("board", ["owner"], { params: { boardId: "1" } });

            expectError(error, UnauthorizedError, "Not authenticated");
            expect(next).not.toHaveBeenCalled();
            expect(mocks.findMember).not.toHaveBeenCalled();
        });

        it.each([["abc"], [""], [undefined]])("throws 400 for invalid board id %j", async boardId => {
            const params: Record<string, string> = boardId === undefined ? {} : { boardId };
            const { error, next } = await callMiddleware("board", ["owner"], { userId: 1, params });

            expectError(error, BadRequestError, "Invalid board id");
            expect(next).not.toHaveBeenCalled();
        });

        it("throws 404 when the board does not exist", async () => {
            mocks.findBoard.mockResolvedValue(null);

            const { error, next } = await callMiddleware("board", ["owner"], { userId: 1, params: { boardId: "7" } });

            expectError(error, NotFoundError, "Resource not found");
            expect(next).not.toHaveBeenCalled();
        });

        it("throws 403 when the user is not a member of the workspace", async () => {
            mocks.findBoard.mockResolvedValue({ workspaceId: 5 });
            mocks.findMember.mockResolvedValue(null);

            const { error, next } = await callMiddleware("board", ["owner"], { userId: 1, params: { boardId: "7" } });

            expectError(error, ForbiddenError, "You are not a member of this workspace");
            expect(next).not.toHaveBeenCalled();
        });

        it("looks up the membership by the workspace of the board and the current user", async () => {
            mocks.findBoard.mockResolvedValue({ workspaceId: 5 });
            mocks.findMember.mockResolvedValue({ role: "owner" });

            await callMiddleware("board", ["owner"], { userId: 1, params: { boardId: "7" } });

            expect(mocks.findMember).toHaveBeenCalledWith({ where: { workspaceId: 5, userId: 1 } });
        });

        // Матрица ролей: какая роль проходит при каком списке разрешённых
        it.each([
            { role: "owner", allowed: ["owner"], passes: true },
            { role: "owner", allowed: ["owner", "member"], passes: true },
            { role: "member", allowed: ["owner", "member"], passes: true },
            { role: "member", allowed: ["owner"], passes: false },
        ])("role $role with allowed $allowed -> passes: $passes", async ({ role, allowed, passes }) => {
            mocks.findBoard.mockResolvedValue({ workspaceId: 5 });
            mocks.findMember.mockResolvedValue({ role });

            const { error, next } = await callMiddleware("board", allowed, { userId: 1, params: { boardId: "7" } });

            if (passes) {
                expect(error).toBeUndefined();
                expect(next).toHaveBeenCalledTimes(1);
            } else {
                expectError(error, ForbiddenError, "Insufficient permissions");
                expect(next).not.toHaveBeenCalled();
            }
        });
    });

    describe("resourceType: workspace", () => {
        it("uses the workspace id from params and does not query the board", async () => {
            mocks.findMember.mockResolvedValue({ role: "owner" });

            const { next } = await callMiddleware("workspace", ["owner"], { userId: 1, params: { workspaceId: "3" } });

            expect(mocks.findBoard).not.toHaveBeenCalled();
            expect(mocks.findMember).toHaveBeenCalledWith({ where: { workspaceId: 3, userId: 1 } });
            expect(next).toHaveBeenCalledTimes(1);
        });

        it("throws 400 for an invalid workspace id", async () => {
            const { error, next } = await callMiddleware("workspace", ["owner"], {
                userId: 1,
                params: { workspaceId: "abc" },
            });

            expectError(error, BadRequestError, "Invalid workspace id");
            expect(next).not.toHaveBeenCalled();
        });

        it("throws 403 for a member when only owner is allowed", async () => {
            mocks.findMember.mockResolvedValue({ role: "member" });

            const { error, next } = await callMiddleware("workspace", ["owner"], {
                userId: 1,
                params: { workspaceId: "3" },
            });

            expectError(error, ForbiddenError, "Insufficient permissions");
            expect(next).not.toHaveBeenCalled();
        });
    });
});
