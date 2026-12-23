import type { Request, Response } from "express";
import * as workspaceService from "./workspace.service";

export async function create(req: Request, res: Response) {
    const workspace = await workspaceService.createWorkspace(req.userId!, req.body);
    res.status(201).json(workspace);
}

export async function getAll(req: Request, res: Response) {
    const workspaces = await workspaceService.getUserWorkspaces(req.userId!);
    res.status(200).json(workspaces);
}

export async function getOne(req: Request, res: Response) {
    const { workspaceId } = req.params;
    const workspace = await workspaceService.getWorkspaceById(Number(workspaceId));
    res.status(200).json(workspace);
}

export async function update(req: Request, res: Response) {
    const { workspaceId } = req.params;
    const updatedWorkspace = await workspaceService.updateWorkspace(Number(workspaceId), req.body);
    res.status(200).json(updatedWorkspace);
}

export async function remove(req: Request, res: Response) {
    const { workspaceId } = req.params;
    await workspaceService.deleteWorkspace(Number(workspaceId));
    res.status(204).send();
}

export async function getMembers(req: Request, res: Response) {
    const { workspaceId } = req.params;
    const members = await workspaceService.getMembers(Number(workspaceId));
    res.status(200).json(members);
}

export async function addMember(req: Request, res: Response) {
    const { workspaceId } = req.params;
    const member = await workspaceService.addMember(Number(workspaceId), req.body.email);
    res.status(201).json(member);
}

export async function updateMemberRole(req: Request, res: Response) {
    const { workspaceId, memberId } = req.params;
    const member = await workspaceService.updateMemberRole(Number(workspaceId), Number(memberId), req.body.role);
    res.status(200).json(member);
}

export async function removeMember(req: Request, res: Response) {
    const { workspaceId, memberId } = req.params;
    await workspaceService.removeMember(Number(workspaceId), Number(memberId), req.userId!);
    res.status(204).send();
}

export async function updateMembers(req: Request, res: Response) {
    const { workspaceId } = req.params;
    const members = await workspaceService.updateMembers(Number(workspaceId), req.userId!, req.body);
    res.status(200).json(members);
}
