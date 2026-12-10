import type { IncomingMessage } from "node:http";

import env from "../config/env";

const REFRESH_COOKIE_NAME = "refresh_token";
const REFRESH_COOKIE_PATH = "/api/v1/auth";

const CART_COOKIE_NAME = "cart_session";
const CART_COOKIE_PATH = "/api/v1";

function getCookieValue(req: IncomingMessage, name: string): string | null {
    const cookieHeader = req.headers.cookie;

    // No Cookie header means the browser did not send this cookie.
    if (!cookieHeader) {
        return null;
    }

    // A request can contain several cookies, separated by semicolons.
    for (const cookie of cookieHeader.split(";")) {
        // Split at the first "=" because a cookie value can contain more "=" characters.
        const separatorIndex = cookie.indexOf("=");

        if (separatorIndex === -1) {
            continue;
        }

        const cookieName = cookie.slice(0, separatorIndex).trim();

        const cookieValue = cookie.slice(separatorIndex + 1).trim();

        if (cookieName !== name) {
            continue;
        }

        // Cookie values are URL-encoded when we create them; malformed values are ignored.
        try {
            return decodeURIComponent(cookieValue);
        } catch {
            return null;
        }
    }

    return null;
}

// =========================================
// REFRESH COOKIE
// =========================================

export function getRefreshCookie(req: IncomingMessage): string | null {
    return getCookieValue(req, REFRESH_COOKIE_NAME);
}

export function createRefreshCookie(token: string, expiresAt: Date): string {
    // Max-Age is measured in seconds; never send a negative lifetime.
    const maxAge = Math.max(
        0,
        Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );

    // HttpOnly blocks JavaScript access; Path and SameSite limit where the browser sends it.
    const parts = [
        `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}`,
        "HttpOnly",
        `Path=${REFRESH_COOKIE_PATH}`,
        "SameSite=Lax",
        `Expires=${expiresAt.toUTCString()}`,
        `Max-Age=${maxAge}`,
    ];

    // Add Secure in environments that serve the API over HTTPS.
    if (env.COOKIE_SECURE) {
        parts.push("Secure");
    }

    return parts.join("; ");
}

export function clearRefreshCookie(): string {
    // Use the same name and path as when creating the cookie so the browser removes it.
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

// =========================================
// CART COOKIE
// =========================================

export function getCartSessionCookie(req: IncomingMessage): string | null {
    return getCookieValue(req, CART_COOKIE_NAME);
}

export function createCartSessionCookie(
    token: string,
    expiresAt: Date,
): string {
    // Keep the cart cookie only as long as its server-side session is valid.
    const maxAge = Math.max(
        0,
        Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );

    // HttpOnly blocks JavaScript access; this cookie is available across the API.
    const parts = [
        `${CART_COOKIE_NAME}=${encodeURIComponent(token)}`,
        "HttpOnly",
        `Path=${CART_COOKIE_PATH}`,
        "SameSite=Lax",
        `Expires=${expiresAt.toUTCString()}`,
        `Max-Age=${maxAge}`,
    ];

    if (env.COOKIE_SECURE) {
        parts.push("Secure");
    }

    return parts.join("; ");
}

export function clearCartSessionCookie(): string {
    // The name and path must match the original cookie for the browser to remove it.
    const parts = [
        `${CART_COOKIE_NAME}=`,
        "HttpOnly",
        `Path=${CART_COOKIE_PATH}`,
        "SameSite=Lax",
        "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
        "Max-Age=0",
    ];

    if (env.COOKIE_SECURE) {
        parts.push("Secure");
    }

    return parts.join("; ");
}
