import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware";
import { requireRole } from "../../middleware/rbac.middleware";
import { validate } from "../../middleware/validate.middleware";
import * as workspaceController from "./workspace.controller";
import { memberSchema, workspaceSchema } from "@myapp/shared-types";
import { validateIdParams } from "../../middleware/id-params.middleware";

export const workspaceRouter = Router();
validateIdParams(workspaceRouter, "workspaceId", "memberId");

workspaceRouter.post("/", requireAuth, validate(workspaceSchema.workspaceSchema), workspaceController.create);
workspaceRouter.get("/", requireAuth, workspaceController.getAll);
workspaceRouter.get(
    "/:workspaceId",
    requireAuth,
    requireRole("workspace", ["owner", "member"]),
    workspaceController.getOne,
);
workspaceRouter.patch(
    "/:workspaceId",
    requireAuth,
    requireRole("workspace", ["owner", "member"]),
    validate(workspaceSchema.workspaceSchema),
    workspaceController.update,
);
workspaceRouter.delete("/:workspaceId", requireAuth, requireRole("workspace", ["owner"]), workspaceController.remove);

workspaceRouter.get(
    "/:workspaceId/members",
    requireAuth,
    requireRole("workspace", ["owner", "member"]),
    workspaceController.getMembers,
);
workspaceRouter.post(
    "/:workspaceId/members",
    requireAuth,
    requireRole("workspace", ["owner"]),
    validate(memberSchema.addMemberSchema),
    workspaceController.addMember,
);

workspaceRouter.patch(
    "/:workspaceId/members",
    requireAuth,
    requireRole("workspace", ["owner", "member"]),
    validate(memberSchema.updateMembersSchema),
    workspaceController.updateMembers,
);

workspaceRouter.patch(
    "/:workspaceId/members/:memberId",
    requireAuth,
    requireRole("workspace", ["owner"]),
    validate(memberSchema.updateMemberRoleSchema),
    workspaceController.updateMemberRole,
);
workspaceRouter.delete(
    "/:workspaceId/members/:memberId",
    requireAuth,
    requireRole("workspace", ["owner", "member"]),
    workspaceController.removeMember,
);
