import type { NextFunction, Request, Response } from "express";
import { Prisma } from "../generated/prisma/client";
import { AppError } from "../lib/errors";

export function notFoundHandler(_req: Request, res: Response) {
    res.status(404).json({ message: "Route not found" });
}

// Четыре параметра обязательны: по ним Express понимает, что это обработчик ошибок.
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
    if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
        return;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2025") {
            res.status(404).json({ message: "Resource not found" });
            return;
        }
        if (error.code === "P2002") {
            res.status(409).json({ message: "Resource already exists" });
            return;
        }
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
