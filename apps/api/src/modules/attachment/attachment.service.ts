import path from "node:path";
import { randomUUID } from "node:crypto";
import type { TaskAttachment } from "@myapp/shared-types";
import { prisma } from "../../prisma";
import { getExtensionByMime } from "../../lib/upload";
import { saveStoredFile, readStoredFile, removeStoredFile } from "../../lib/blob-storage";
import { NotFoundError } from "../../lib/errors";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".webp", ".gif"]);
type AttachmentRow = { id: number; fileName: string; fileUrl: string; fileSize: number; createdAt: Date };

function isImageFile(storedName: string): boolean {
    return IMAGE_EXTENSIONS.has(path.extname(storedName).toLowerCase());
}

function toTaskAttachment(row: AttachmentRow): TaskAttachment {
    return {
        id: row.id,
        fileName: row.fileName,
        fileSize: row.fileSize,
        createdAt: row.createdAt.toISOString(),
        isImage: isImageFile(row.fileUrl),
    };
}

function decodeFileName(name: string): string {
    if ([...name].some(char => char.charCodeAt(0) > 255)) return name;
    const decoded = Buffer.from(name, "latin1").toString("utf8");
    return decoded.includes("\uFFFD") ? name : decoded;
}

export async function getAttachments(boardId: number, taskId: number): Promise<TaskAttachment[]> {
    const attachments = await prisma.attachment.findMany({
        where: { taskId, task: { column: { boardId } } },
        orderBy: { createdAt: "asc" },
    });
    return attachments.map(toTaskAttachment);
}

export async function createAttachment(
    boardId: number,
    taskId: number,
    file: Express.Multer.File,
): Promise<TaskAttachment> {
    const task = await prisma.task.findFirst({
        where: { id: taskId, column: { boardId } },
        select: { id: true },
    });
    if (!task) throw new NotFoundError("Task not found");

    const storedName = `${randomUUID()}.${getExtensionByMime(file.mimetype) ?? "bin"}`;
    await saveStoredFile(storedName, file.buffer, file.mimetype);

    try {
        const attachment = await prisma.attachment.create({
            data: {
                taskId,
                fileName: decodeFileName(file.originalname),
                fileUrl: storedName,
                fileSize: file.size,
            },
        });
        return toTaskAttachment(attachment);
    } catch (error) {
        // Файл уже в хранилище, а запись в базе не создалась: убираем его.
        await removeStoredFile(storedName);
        throw error;
    }
}

export async function getAttachmentFile(boardId: number, taskId: number, attachmentId: number) {
    const attachment = await prisma.attachment.findFirst({
        where: { id: attachmentId, taskId, task: { column: { boardId } } },
    });
    if (!attachment) throw new NotFoundError("Attachment not found");

    return {
        stream: await readStoredFile(attachment.fileUrl),
        storedName: attachment.fileUrl,
        fileName: attachment.fileName,
        isImage: isImageFile(attachment.fileUrl),
    };
}
export async function deleteAttachment(boardId: number, taskId: number, attachmentId: number): Promise<void> {
    const existing = await prisma.attachment.findFirst({
        where: { id: attachmentId, taskId, task: { column: { boardId } } },
        select: { id: true, fileUrl: true },
    });
    if (!existing) throw new NotFoundError("Attachment not found");

    await prisma.attachment.delete({ where: { id: attachmentId } });
    await removeStoredFile(existing.fileUrl);
}
