import type { Request, Response } from "express";
import * as attachmentService from "./attachment.service";
import { emitBoardChanged } from "../../socket/emit";
import { BadRequestError } from "../../lib/errors";
import path from "node:path";

export async function getAll(req: Request, res: Response) {
    const { boardId, taskId } = req.params;
    const attachments = await attachmentService.getAttachments(Number(boardId), Number(taskId));
    res.status(200).json(attachments);
}

export async function download(req: Request, res: Response) {
    const { boardId, taskId, attachmentId } = req.params;
    const { stream, storedName, fileName, isImage } = await attachmentService.getAttachmentFile(
        Number(boardId),
        Number(taskId),
        Number(attachmentId),
    );

    // Запрещаем браузеру "угадывать" тип содержимого по самому файлу.
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (isImage) {
        res.type(path.extname(storedName)); // открывается прямо в <img>
    } else {
        res.attachment(fileName); // скачивается с оригинальным именем
    }

    // Ошибка потока может случиться и до отправки заголовков, и в середине передачи файла.
    stream.on("error", () => {
        if (!res.headersSent) {
            res.status(404).json({ message: "File not found" });
        } else {
            res.destroy();
        }
    });
    stream.pipe(res);
}

export async function upload(req: Request, res: Response) {
    const { boardId, taskId } = req.params;
    // Файл кладёт в req.file middleware uploadSingleFile, но TS этого не знает, поэтому проверяем.
    const file = req.file;
    if (!file) {
        throw new BadRequestError("File is required");
    }
    const attachment = await attachmentService.createAttachment(Number(boardId), Number(taskId), file);
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(201).json(attachment);
}

export async function remove(req: Request, res: Response) {
    const { boardId, taskId, attachmentId } = req.params;
    await attachmentService.deleteAttachment(Number(boardId), Number(taskId), Number(attachmentId));
    emitBoardChanged(Number(boardId), req.header("x-socket-id"));
    res.status(204).send();
}
