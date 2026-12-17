import type { Request, Response } from "express";
import { getCurrentUser, loginUser, logoutUser, registerUser, updateToken, validateSession } from "./auth.service";
import { clearAuthCookies, setAuthCookies } from "../../lib/cookies";
import { UnauthorizedError } from "../../lib/errors";

export async function me(req: Request, res: Response) {
    const user = await getCurrentUser(req.userId!);
    res.status(200).json(user);
}

export async function register(req: Request, res: Response) {
    const user = await registerUser(req.body);
    res.status(201).json(user);
}

export async function login(req: Request, res: Response) {
    const { user, accessToken, refreshToken } = await loginUser(req.body);
    setAuthCookies(res, accessToken, refreshToken);
    res.status(200).json(user);
}

export async function logout(req: Request, res: Response) {
    const token = req.cookies?.refreshToken;
    if (token) {
        await logoutUser(token);
    }
    clearAuthCookies(res);
    res.status(200).json({ message: "Logout successfully" });
}

export async function refresh(req: Request, res: Response) {
    const token: string = req.cookies?.refreshToken;
    if (!token) {
        throw new UnauthorizedError("No refresh token provided");
    }
    try {
        const { safeRefreshToken } = await validateSession(token);
        const userId = safeRefreshToken.userId;
        const { newAccessToken, newRefreshToken } = await updateToken(safeRefreshToken.id, userId);

        setAuthCookies(res, newAccessToken, newRefreshToken);
        res.status(200).json({ message: "Token refreshed" });
    } catch (error) {
        // Сессия недействительна (токен просрочен, отозван, не найден): отзываем его и чистим куки.
        // Сбой базы или сети сюда не относится: он не должен разлогинивать пользователя, поэтому уходит как 500.
        if (error instanceof UnauthorizedError) {
            await logoutUser(token).catch(() => {});
            clearAuthCookies(res);
        }
        throw error;
    }
}
