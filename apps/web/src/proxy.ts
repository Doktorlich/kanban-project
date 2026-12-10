import { NextRequest, NextResponse } from "next/server";

const PUBLIC_AUTH_PATHS = ["/login", "/register"];
export function proxy(request: NextRequest) {
    // accessToken живёт 15 минут и браузер удаляет его сам, а refreshToken остаётся на 30 дней.
    // Просроченный access обновит apiFetch, поэтому пускаем и с одним refreshToken.
    const hasSession = request.cookies.has("accessToken") || request.cookies.has("refreshToken");
    const isAuthPath = PUBLIC_AUTH_PATHS.includes(request.nextUrl.pathname);

    if (!hasSession && !isAuthPath) {
        return NextResponse.redirect(new URL("/login", request.url));
    }

    if (hasSession && isAuthPath) {
        return NextResponse.redirect(new URL("/workspaces", request.url));
    }
    return NextResponse.next();
}

export const config = {
    matcher: ["/workspaces/:path*", "/login", "/register"],
};
