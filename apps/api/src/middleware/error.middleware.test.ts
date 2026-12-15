import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { errorHandler, notFoundHandler } from "./error.middleware";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from "../lib/errors";

// Поддельный res: status(...).json(...) работает цепочкой, как в Express
function createRes() {
    const res = { status: vi.fn(), json: vi.fn() };
    res.status.mockReturnValue(res);
    return res;
}

function handle(error: unknown) {
    const res = createRes();
    errorHandler(error, {} as Request, res as unknown as Response, vi.fn() as unknown as NextFunction);
    return res;
}

// Ошибка в том виде, в котором её бросает Prisma: настоящий класс не нужен, обработчик смотрит на имя и код
function prismaError(code: string) {
    return Object.assign(new Error("Detailed prisma message with model and field names"), {
        name: "PrismaClientKnownRequestError",
        code,
    });
}

describe("errorHandler", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        { error: new BadRequestError("Bad data"), status: 400, message: "Bad data" },
        { error: new UnauthorizedError("Nope"), status: 401, message: "Nope" },
        { error: new ForbiddenError("Denied"), status: 403, message: "Denied" },
        { error: new NotFoundError("Task not found"), status: 404, message: "Task not found" },
        { error: new ConflictError("Already there"), status: 409, message: "Already there" },
    ])("maps $error.name to $status", ({ error, status, message }) => {
        const res = handle(error);

        expect(res.status).toHaveBeenCalledWith(status);
        expect(res.json).toHaveBeenCalledWith({ message });
    });

    it("uses default messages of the error classes", () => {
        expect(handle(new NotFoundError()).json).toHaveBeenCalledWith({ message: "Resource not found" });
        expect(handle(new UnauthorizedError()).json).toHaveBeenCalledWith({ message: "Not authenticated" });
    });

    it("maps Prisma P2025 (record not found) to 404 without leaking details", () => {
        const res = handle(prismaError("P2025"));

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: "Resource not found" });
    });

    it("maps Prisma P2002 (unique constraint) to 409", () => {
        const res = handle(prismaError("P2002"));

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ message: "Resource already exists" });
    });

    it("maps an invalid JSON body to 400", () => {
        const error = Object.assign(new SyntaxError("Unexpected token"), { type: "entity.parse.failed" });
        const res = handle(error);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ message: "Invalid JSON body" });
    });

    it("answers 500 with a generic message for unknown errors and logs the real cause", () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const cause = new Error("connection to db failed: password=secret");
        const res = handle(cause);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ message: "Internal server error" });
        expect(consoleError).toHaveBeenCalledWith(cause);
    });

    it("answers 500 for Prisma errors with other codes", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const res = handle(prismaError("P1001"));

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ message: "Internal server error" });
    });
});

describe("notFoundHandler", () => {
    it("answers 404 for unknown routes", () => {
        const res = createRes();
        notFoundHandler({} as Request, res as unknown as Response);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: "Route not found" });
    });
});
