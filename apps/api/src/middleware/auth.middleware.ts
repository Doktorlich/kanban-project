import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../lib/jwt";
import { UnauthorizedError } from "../lib/errors";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
    const token = req?.cookies.accessToken;

    if (!token) {
        throw new UnauthorizedError();
    }

    try {
        const payload = verifyAccessToken(token);
        req.userId = payload.userId;
        next();
    } catch {
        throw new UnauthorizedError("Invalid or expired token");
    }
}
