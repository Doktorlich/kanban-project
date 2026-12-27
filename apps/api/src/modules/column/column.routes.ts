import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/rbac.middleware";
import * as columnController from "./column.controller";
import { columnSchema } from "@myapp/shared-types";
import { validate } from "../../middleware/validate.middleware";
import { validateIdParams } from "../../middleware/id-params.middleware";

export const columnRouter = Router({ mergeParams: true });
validateIdParams(columnRouter, "columnId");

columnRouter.post(
    "/",
    requireAuth,
    requireRole("board", ["owner"]),
    validate(columnSchema.createColumnSchema),
    columnController.create,
);
columnRouter.post("/defaults", requireAuth, requireRole("board", ["owner"]), columnController.createDefaults);
columnRouter.get("/", requireAuth, requireRole("board", ["owner", "member"]), columnController.getAll);
columnRouter.get("/:columnId", requireAuth, requireRole("board", ["owner", "member"]), columnController.getOne);

columnRouter.patch(
    "/:columnId",
    requireAuth,
    requireRole("board", ["owner"]),
    validate(columnSchema.updateColumnSchema),
    columnController.update,
);

columnRouter.delete("/:columnId", requireAuth, requireRole("board", ["owner"]), columnController.remove);
