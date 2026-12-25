const EDITED_THRESHOLD_MS = 1000;

export function formatChatDate(iso: string, now: Date = new Date()): string {
    const date = new Date(iso);
    const time = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const dayDiff = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);

    if (dayDiff === 0) return time;
    if (dayDiff === 1) return `Yesterday, ${time}`;

    const sameYear = date.getFullYear() === now.getFullYear();
    const day = date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        ...(sameYear ? {} : { year: "numeric" }),
    });
    return `${day}, ${time}`;
}

export function isEdited(createdAt: string, updatedAt: string): boolean {
    return new Date(updatedAt).getTime() - new Date(createdAt).getTime() > EDITED_THRESHOLD_MS;
}

// Срок хранится как дата без времени ("2026-12-30"), поэтому показываем и сравниваем её как есть,
// без перевода во время суток и часовые пояса (иначе дата может сдвинуться на день).
export function toDateKey(dueDate: string): string {
    return dueDate.slice(0, 10);
}

export function formatDueDate(dueDate: string): string {
    return new Date(`${toDateKey(dueDate)}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
    });
}

// Срок просрочен, если он раньше сегодняшнего дня (сам день срока ещё не просрочка)
export function isOverdue(dueDate: string | null | undefined, now: Date = new Date()): boolean {
    if (!dueDate) return false;
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return toDateKey(dueDate) < `${now.getFullYear()}-${month}-${day}`;
}
