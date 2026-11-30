import type { IncomingMessage } from "node:http";

import env from "../config/env";

const REFRESH_COOKIE_NAME = "refresh_token";

const REFRESH_COOKIE_PATH = "/api/v1/auth";

export function getRefreshCookie(req: IncomingMessage): string | null {
    const cookieHeader = req.headers.cookie;

    if (!cookieHeader) {
        return null;
    }

    const cookies = cookieHeader.split(";");

    for (const cookie of cookies) {
        const separatorIndex = cookie.indexOf("=");

        if (separatorIndex === -1) {
            continue;
        }

        const name = cookie.slice(0, separatorIndex).trim();

        const value = cookie.slice(separatorIndex + 1).trim();

        if (name === REFRESH_COOKIE_NAME && value.length > 0) {
            try {
                return decodeURIComponent(value);
            } catch {
                return null;
            }
        }
    }

    return null;
}

export function createRefreshCookie(token: string, expiresAt: Date): string {
    const maxAge = Math.max(
        0,
        Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );

    const parts = [
        `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
        "HttpOnly",
        `Path=${REFRESH_COOKIE_PATH}`,
        "SameSite=Lax",
        `Expires=${expiresAt.toUTCString()}`,
        `Max-Age=${maxAge}`,
    ];

    if (env.COOKIE_SECURE) {
        parts.push("Secure");
    }

    return parts.join("; ");
}

export function clearRefreshCookie(): string {
    const parts = [
        `${REFRESH_COOKIE_NAME}=`,
        "HttpOnly",
        `Path=${REFRESH_COOKIE_PATH}`,
        "SameSite=Lax",
        "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
        "Max-Age=0",
    ];

    if (env.COOKIE_SECURE) {
        parts.push("Secure");
    }

    return parts.join("; ");
}
