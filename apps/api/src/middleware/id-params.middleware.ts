import type { NextFunction, Request, Response, Router } from "express";
import { BadRequestError } from "../lib/errors";

// Id в базе: autoincrement Int (32 бита), поэтому допустимы только положительные целые до 2147483647.
const MAX_ID = 2_147_483_647;

export function isValidId(value: unknown): boolean {
    if (typeof value !== "string" || !/^\d+$/.test(value)) return false;
    const id = Number(value);
    return id >= 1 && id <= MAX_ID;
}

// Обработчик для router.param: Express вызывает его до роута, когда в пути встретился параметр с этим именем.
export function parseIdParam(_req: Request, _res: Response, next: NextFunction, value: unknown, name: string) {
    if (!isValidId(value)) {
        // taskId -> "Invalid task id"
        next(new BadRequestError(`Invalid ${name.replace(/Id$/, "")} id`));
        return;
    }
    next();
}

// Регистрирует проверку для перечисленных параметров на роутере или на приложении.
// Param-обработчики не наследуются вложенными роутерами, поэтому вызывать нужно на каждом роутере,
// в чьих собственных путях есть такой параметр, а параметры из путей монтирования (app.use) проверяются на app.
export function validateIdParams(target: Pick<Router, "param">, ...names: string[]) {
    for (const name of names) {
        target.param(name, parseIdParam);
    }
}
