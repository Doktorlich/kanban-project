import { Router } from "express";
import * as boardController from "./board.controller";
import { requireAuth } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/rbac.middleware";
import { boardSchema } from "@myapp/shared-types";
import { validate } from "../../middleware/validate.middleware";
import { validateIdParams } from "../../middleware/id-params.middleware";

export const boardRouter = Router({ mergeParams: true });
validateIdParams(boardRouter, "boardId");

boardRouter.post(
    "/",
    requireAuth,
    requireRole("workspace", ["owner"]),
    validate(boardSchema.boardSchema),
    boardController.create,
);
boardRouter.get("/", requireAuth, requireRole("workspace", ["owner", "member"]), boardController.getAll);
boardRouter.get("/:boardId", requireAuth, requireRole("board", ["owner", "member"]), boardController.getOne);
boardRouter.patch(
    "/:boardId",
    requireAuth,
    requireRole("board", ["owner"]),
    validate(boardSchema.boardSchema),
    boardController.update,
);
boardRouter.delete("/:boardId", requireAuth, requireRole("board", ["owner"]), boardController.remove);
