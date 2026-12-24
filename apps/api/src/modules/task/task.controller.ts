import type { Request, Response } from "express";
import * as taskService from "./task.service";
import { emitBoardChanged, emitTasksReordered } from "../../socket/emit";
import { UnauthorizedError } from "../../lib/errors";

export async function create(req: Request, res: Response) {
    const { boardId, columnId } = req.params;
    const creatorId = req.userId;

    if (!creatorId) {
        throw new UnauthorizedError();
    }
    const task = await taskService.createTask(Number(boardId), Number(columnId), Number(creatorId), req.body);
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(201).json(task);
}

export async function getAll(req: Request, res: Response) {
    const { columnId } = req.params;
    const tasks = await taskService.getTasks(Number(columnId));
    res.status(200).json(tasks);
}

export async function getOne(req: Request, res: Response) {
    const { boardId, taskId } = req.params;
    const task = await taskService.getTaskById(Number(boardId), Number(taskId));
    res.status(200).json(task);
}

export async function update(req: Request, res: Response) {
    const { boardId, taskId } = req.params;
    const task = await taskService.updateTask(Number(boardId), Number(taskId), req.body);
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(200).json(task);
}

export async function remove(req: Request, res: Response) {
    const { boardId, taskId } = req.params;
    await taskService.deleteTask(Number(boardId), Number(taskId));
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(204).send();
}

export async function reorder(req: Request, res: Response) {
    const { boardId } = req.params;
    await taskService.reorderTasks(Number(boardId), req.body);
    try {
        emitTasksReordered(Number(boardId), req.header("x-socket-id"));
    } catch (error) {
        console.error("Failed to emit tasks:reordered", error);
    }
    res.status(204).send();
}
