import { socket } from "@/lib/socket";
import { redirectToLogin, refreshSession } from "@/lib/session";

export const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

// Эти эндпоинты сами отвечают 401 по своей логике ("неверный пароль"): обновлять для них токен не нужно.
const NO_REFRESH_PATHS = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"];

function sendRequest(path: string, options?: RequestInit): Promise<Response> {
    const isFormData = options?.body instanceof FormData;
    return fetch(`${BASE_URL}${path}`, {
        ...options,
        credentials: "include",
        headers: {
            ...(isFormData ? {} : { "Content-Type": "application/json" }),
            ...options?.headers,
            ...(socket.id ? { "X-Socket-Id": socket.id } : {}),
        },
    });
}

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
    let response = await sendRequest(path, options);

    if (response.status === 401 && !NO_REFRESH_PATHS.includes(path)) {
        const result = await refreshSession();
        if (result === "ok") {
            response = await sendRequest(path, options);
        } else if (result === "expired") {
            redirectToLogin();
        }
    }

    if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        throw new Error(errorBody?.message ?? "Request failed");
    }
    if (response.status === 204) {
        return undefined as T;
    }
    return response.json();
}
