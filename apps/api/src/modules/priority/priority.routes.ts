import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware";
import { prisma } from "../../prisma";

export const priorityRouter = Router();

priorityRouter.get("/", requireAuth, async (req, res) => {
    const priorities = await prisma.priority.findMany({ orderBy: { weight: "asc" } });
    res.status(200).json(priorities);
});
