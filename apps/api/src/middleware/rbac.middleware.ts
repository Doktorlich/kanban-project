import type { Request, Response, NextFunction } from "express";
import { prisma } from "../prisma";
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from "../lib/errors";

type ResourceType = "workspace" | "board";

async function resolveWorkspaceId(resourceType: ResourceType, resourceId: number) {
    if (resourceType === "workspace") {
        return resourceId;
    }
    const board = await prisma.board.findUnique({
        where: {
            id: resourceId,
        },
        select: {
            workspaceId: true,
        },
    });
    return board?.workspaceId ?? null;
}

export function requireRole(resourceType: ResourceType, allowedRoles: string[]) {
    return async (req: Request, res: Response, next: NextFunction) => {
        const userId = req.userId;
        if (!userId) {
            throw new UnauthorizedError();
        }

        const resourceIdParam = resourceType === "workspace" ? req.params.workspaceId : req.params.boardId;
        const resourceId = Number(resourceIdParam);
        if (!resourceIdParam || Number.isNaN(resourceId)) {
            throw new BadRequestError(`Invalid ${resourceType} id`);
        }

        const workspaceId = await resolveWorkspaceId(resourceType, resourceId);
        if (!workspaceId) {
            throw new NotFoundError();
        }

        const member = await prisma.workspaceMember.findFirst({
            where: {
                workspaceId,
                userId,
            },
        });

        if (!member) {
            throw new ForbiddenError("You are not a member of this workspace");
        }

        if (!allowedRoles.includes(member.role)) {
            throw new ForbiddenError();
        }
        next();
    };
}
