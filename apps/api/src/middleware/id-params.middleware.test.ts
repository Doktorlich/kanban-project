import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { isValidId, parseIdParam, validateIdParams } from "./id-params.middleware";
import { BadRequestError } from "../lib/errors";

describe("isValidId", () => {
    it.each(["1", "42", "2147483647"])("accepts %j", value => {
        expect(isValidId(value)).toBe(true);
    });

    it.each(["abc", "", "0", "-1", "1.5", "1e3", " 1", "1 ", "2147483648", "99999999999", undefined, null, 5])(
        "rejects %j",
        value => {
            expect(isValidId(value)).toBe(false);
        },
    );
});

describe("parseIdParam", () => {
    function run(value: unknown, name: string) {
        const next = vi.fn();
        parseIdParam({} as Request, {} as Response, next as unknown as NextFunction, value, name);
        // Ошибка, с которой вызвали next (если вызвали без аргументов, будет undefined)
        const error: Error | undefined = next.mock.calls[0]?.[0];
        return { next, error };
    }

    it("passes a valid id on without an error", () => {
        const { next, error } = run("7", "taskId");

        expect(next).toHaveBeenCalledTimes(1);
        expect(error).toBeUndefined();
    });

    it("passes BadRequestError to next for an invalid id", () => {
        const { next, error } = run("abc", "taskId");

        expect(next).toHaveBeenCalledTimes(1);
        expect(error).toBeInstanceOf(BadRequestError);
        expect(error?.message).toBe("Invalid task id");
    });

    it("builds the message from the parameter name", () => {
        const { error } = run("x", "attachmentId");

        expect(error?.message).toBe("Invalid attachment id");
    });
});

describe("validateIdParams", () => {
    it("registers the handler for every listed parameter", () => {
        const target = { param: vi.fn() };

        validateIdParams(target as never, "boardId", "taskId");

        expect(target.param).toHaveBeenCalledTimes(2);
        expect(target.param).toHaveBeenCalledWith("boardId", parseIdParam);
        expect(target.param).toHaveBeenCalledWith("taskId", parseIdParam);
    });
});
