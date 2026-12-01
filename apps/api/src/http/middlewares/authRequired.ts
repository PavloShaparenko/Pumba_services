import type { HttpContext } from "../types";

import AppError from "../../errors/AppError";

import { verifyAccessToken } from "../../domain/tokens";

import { getActiveUserById } from "../../services/authService";

export async function authOptional(context: HttpContext): Promise<void> {
    const authorization = context.req.headers.authorization;

    // Guest request.
    if (!authorization) {
        return;
    }

    const match = authorization.match(/^Bearer\s+(.+)$/i);

    if (!match) {
        throw new AppError(401, "UNAUTHORIZED", "Invalid authorization header");
    }

    let claims;

    try {
        claims = verifyAccessToken(match[1]);
    } catch {
        throw new AppError(
            401,
            "UNAUTHORIZED",
            "Invalid or expired access token",
        );
    }

    const user = await getActiveUserById(claims.userId);

    if (!user) {
        throw new AppError(401, "UNAUTHORIZED", "User is unavailable");
    }

    context.user = user;
}

export async function authRequired(context: HttpContext): Promise<void> {
    await authOptional(context);

    if (!context.user) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
}
