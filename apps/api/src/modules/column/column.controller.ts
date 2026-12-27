import type { Request, Response } from "express";
import * as columnService from "./column.service";
import { emitBoardChanged } from "../../socket/emit";

export async function create(req: Request, res: Response) {
    const { boardId } = req.params;

    const column = await columnService.createColumn(Number(boardId), req.body);
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(201).json(column);
}
export async function getOne(req: Request, res: Response) {
    const { boardId, columnId } = req.params;
    const column = await columnService.getColumnById(Number(boardId), Number(columnId));
    res.status(200).json(column);
}

export async function getAll(req: Request, res: Response) {
    const { boardId } = req.params;
    const columns = await columnService.getColumns(Number(boardId));
    res.status(200).json(columns);
}

export async function update(req: Request, res: Response) {
    const { boardId, columnId } = req.params;

    const column = await columnService.updateColumn(Number(boardId), Number(columnId), req.body);
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(200).json(column);
}
export async function remove(req: Request, res: Response) {
    const { boardId, columnId } = req.params;
    await columnService.deleteColumn(Number(boardId), Number(columnId));
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(204).send();
}

export async function createDefaults(req: Request, res: Response) {
    const { boardId } = req.params;
    const columns = await columnService.createDefaultColumns(Number(boardId));
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(201).json(columns);
}
