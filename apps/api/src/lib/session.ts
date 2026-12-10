const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const LAST_REFRESH_KEY = "lastRefreshAt";
const SKIP_WINDOW_MS = 10_000;

// ok: куки обновлены, expired: сессия закончилась (сервер ответил 401), error: сеть или сервер недоступны
export type RefreshResult = "ok" | "expired" | "error";

let refreshPromise: Promise<RefreshResult> | null = null;

function readLastRefreshAt(): number {
    try {
        return Number(localStorage.getItem(LAST_REFRESH_KEY));
    } catch {
        return 0;
    }
}

function writeLastRefreshAt() {
    try {
        localStorage.setItem(LAST_REFRESH_KEY, String(Date.now()));
    } catch {
        // localStorage может быть недоступен (приватный режим): тогда просто работаем без него
    }
}

async function callRefresh(): Promise<RefreshResult> {
    try {
        const response = await fetch(`${BASE_URL}/auth/refresh`, {
            method: "POST",
            credentials: "include",
        });
        if (response.ok) {
            writeLastRefreshAt();
            return "ok";
        }
        return response.status === 401 ? "expired" : "error";
    } catch {
        return "error";
    }
}

// Между вкладками тоже нужна очередь: куки общие, а refresh-токен одноразовый.
async function refreshWithLock(): Promise<RefreshResult> {
    const run = async (): Promise<RefreshResult> => {
        // Пока вкладка ждала очередь, соседняя могла уже обновить токены
        if (Date.now() - readLastRefreshAt() < SKIP_WINDOW_MS) return "ok";
        return callRefresh();
    };
    if (typeof navigator !== "undefined" && navigator.locks) {
        return navigator.locks.request("auth-refresh", run);
    }
    return run();
}

// Все одновременные вызовы в одной вкладке получают один и тот же промис.
export function refreshSession(): Promise<RefreshResult> {
    if (!refreshPromise) {
        refreshPromise = refreshWithLock().finally(() => {
            refreshPromise = null;
        });
    }
    return refreshPromise;
}

export function redirectToLogin() {
    if (window.location.pathname !== "/login") {
        window.location.assign("/login");
    }
}
