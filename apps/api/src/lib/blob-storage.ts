import { Readable } from "node:stream";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { put, get, del } from "@vercel/blob";
import { NotFoundError } from "./errors";

const FOLDER = "attachments";

function toPathname(storedName: string): string {
    return `${FOLDER}/${storedName}`;
}

export async function saveStoredFile(storedName: string, content: Buffer, contentType: string): Promise<void> {
    await put(toPathname(storedName), content, { access: "private", addRandomSuffix: false, contentType });
}

export async function readStoredFile(storedName: string): Promise<Readable> {
    const result = await get(toPathname(storedName), { access: "private" });
    if (!result?.stream) throw new NotFoundError("File not found");
    return Readable.fromWeb(result.stream as unknown as WebReadableStream);
}

// Ошибки не пробрасываем: неудавшаяся чистка не должна ломать запрос.
export async function removeStoredFile(storedName: string): Promise<void> {
    try {
        await del(toPathname(storedName));
    } catch (error) {
        console.error("Failed to remove stored file", error);
    }
}
