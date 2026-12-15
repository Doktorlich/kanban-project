import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors";

// Код ошибки Prisma. Проверяем по имени, а не через instanceof от сгенерированного клиента:
// так middleware и его тесты не зависят от `prisma generate`.
function getPrismaErrorCode(error: unknown): string | undefined {
    if (error instanceof Error && error.name === "PrismaClientKnownRequestError" && "code" in error) {
        return String(error.code);
    }
    return undefined;
}

export function notFoundHandler(_req: Request, res: Response) {
    res.status(404).json({ message: "Route not found" });
}

// Четыре параметра обязательны: по ним Express понимает, что это обработчик ошибок.
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
    }

    const prismaCode = getPrismaErrorCode(error);
    if (prismaCode === "P2025") {
        res.status(404).json({ message: "Resource not found" });
        return;
    }
    if (prismaCode === "P2002") {
        res.status(409).json({ message: "Resource already exists" });
        return;
    }

    // Битый JSON в теле запроса (ошибка express.json)
    if (error instanceof SyntaxError && "type" in error && error.type === "entity.parse.failed") {
        res.status(400).json({ message: "Invalid JSON body" });
        return;
    }

    // Всё остальное: настоящую причину пишем в лог, клиенту отдаём общий текст.
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
}
