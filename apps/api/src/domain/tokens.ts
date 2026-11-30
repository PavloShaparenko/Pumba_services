import { createHash, randomBytes } from "node:crypto";

import jwt, { type SignOptions } from "jsonwebtoken";

import env from "../config/env";

import type { UserRole } from "../db/users";

const JWT_ISSUER = "electro-shop";
const JWT_AUDIENCE = "electro-shop-api";

export interface AccessClaims {
    userId: number;
    role: UserRole;
}

export function createAccessToken(user: {
    id: number;
    role: UserRole;
}): string {
    const options: SignOptions = {
        algorithm: "HS256",
        subject: String(user.id),
        expiresIn: env.JWT_ACCESS_TTL as NonNullable<SignOptions["expiresIn"]>,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
    };

    return jwt.sign(
        {
            role: user.role,
        },
        env.JWT_ACCESS_SECRET,
        options,
    );
}

export function verifyAccessToken(token: string): AccessClaims {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
    });

    if (
        typeof payload === "string" ||
        typeof payload.sub !== "string" ||
        !/^\d+$/.test(payload.sub)
    ) {
        throw new Error("Invalid access token");
    }

    const userId = Number(payload.sub);

    if (!Number.isSafeInteger(userId) || userId < 1) {
        throw new Error("Invalid access token");
    }

    if (payload.role !== "customer" && payload.role !== "admin") {
        throw new Error("Invalid access token");
    }

    return {
        userId,
        role: payload.role,
    };
}

export function createRefreshToken(): string {
    return randomBytes(32).toString("base64url");
}

export function hashRefreshToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}
