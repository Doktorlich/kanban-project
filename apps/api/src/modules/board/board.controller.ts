import type { Request, Response } from "express";
import { createBoard, deleteBoard, getBoardById, getUserBoards, updateBoard } from "./board.service";

export async function create(req: Request, res: Response) {
    const { workspaceId } = req.params;
    const board = await createBoard(Number(workspaceId), req.body);
    res.status(201).json(board);
}

export async function getAll(req: Request, res: Response) {
    const { workspaceId } = req.params;
    const boards = await getUserBoards(Number(workspaceId), req.userId!);
    res.status(200).json(boards);
}

export async function getOne(req: Request, res: Response) {
    const { boardId } = req.params;
    const board = await getBoardById(Number(boardId));
    res.status(200).json(board);
}
export async function update(req: Request, res: Response) {
    const { boardId } = req.params;
    const board = await updateBoard(Number(boardId), req.body);
    res.status(200).json(board);
}
export async function remove(req: Request, res: Response) {
    const { boardId } = req.params;
    await deleteBoard(Number(boardId));
    res.status(204).send();
}
