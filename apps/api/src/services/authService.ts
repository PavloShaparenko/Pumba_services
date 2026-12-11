import pool from "./pool";

import AppError from "../errors/AppError";

import { createUser, findUserByEmail, findUserById } from "../db/users";

import type { PublicUser, UserRecord, UserRole } from "../db/users";

import {
    insertRefreshSession,
    findRefreshSessionByHash,
    deleteRefreshSessionByHash,
} from "../db/refreshSessions";

import { hashPassword, verifyPassword } from "../domain/password";

import {
    createAccessToken,
    createRefreshToken,
    hashRefreshToken,
} from "../domain/tokens";

export interface AuthResult {
    user: PublicUser;
    accessToken: string;
    refreshToken: string;
    expiresAt: Date;
}

interface RegisterInput {
    email: string;
    password: string;
    name: string;
    phone: string | null;
}

function validationError(): never {
    throw new AppError(422, "VALIDATION_ERROR", "Invalid input data");
}

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateEmail(value: unknown): string {
    if (typeof value !== "string") {
        return validationError();
    }

    const email = value.trim();

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return validationError();
    }

    return email;
}

function validateRegisterInput(input: unknown): RegisterInput {
    if (!isObject(input)) {
        return validationError();
    }

    const email = validateEmail(input.email);

    if (
        typeof input.password !== "string" ||
        input.password.length < 8 ||
        input.password.length > 128
    ) {
        return validationError();
    }

    if (typeof input.name !== "string") {
        return validationError();
    }

    const name = input.name.trim();

    if (name.length === 0 || name.length > 100) {
        return validationError();
    }

    let phone: string | null = null;

    if (input.phone !== undefined && input.phone !== null) {
        if (typeof input.phone !== "string") {
            return validationError();
        }

        phone = input.phone.trim();

        if (phone.length > 32) {
            return validationError();
        }

        if (phone.length === 0) {
            phone = null;
        }
    }

    return {
        email,
        password: input.password,
        name,
        phone,
    };
}

function validateLoginInput(input: unknown): {
    email: string;
    password: string;
} {
    if (!isObject(input)) {
        return validationError();
    }

    const email = validateEmail(input.email);

    if (
        typeof input.password !== "string" ||
        input.password.length === 0 ||
        input.password.length > 128
    ) {
        return validationError();
    }

    return {
        email,
        password: input.password,
    };
}

function toPublicUser(user: UserRecord): PublicUser {
    return {
        id: Number(user.id), //because the id is a bigint in the database, we need to convert it to a number
        email: user.email,
        name: user.name,
        role: user.role,
    };
}

function createExpiresAt(): Date {
    return new Date(Date.now() + 24 * 60 * 60 * 1000 * getRefreshTtlDays());
}

function getRefreshTtlDays(): number {
    // Значение берётся из централизованного env.
    return refreshTtlDays;
}

import env from "../config/env";

const refreshTtlDays = env.REFRESH_TTL_DAYS;

function buildAuthResult(
    user: UserRecord,
    refreshToken: string,
    expiresAt: Date,
): AuthResult {
    const publicUser = toPublicUser(user);

    return {
        user: publicUser,
        accessToken: createAccessToken(publicUser),
        refreshToken,
        expiresAt,
    };
}

function isPgError(error: unknown, code: string): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === code
    );
}

// REGISTER

export async function register(input: unknown): Promise<AuthResult> {
    const data = validateRegisterInput(input);

    const passwordHash = await hashPassword(data.password);

    const refreshToken = createRefreshToken();
    const tokenHash = hashRefreshToken(refreshToken);
    const expiresAt = createExpiresAt();

    const client = await pool.connect();

    let transactionOpen = false;

    try {
        await client.query("BEGIN");
        transactionOpen = true;

        const user = await createUser(client, {
            email: data.email,
            passwordHash,
            name: data.name,
            phone: data.phone,
        });

        await insertRefreshSession(client, {
            userId: user.id,
            tokenHash,
            expiresAt,
        });

        await client.query("COMMIT");
        transactionOpen = false;

        return buildAuthResult(user, refreshToken, expiresAt);
    } catch (error) {
        if (transactionOpen) {
            await client.query("ROLLBACK").catch(console.error);
        }

        if (isPgError(error, "23505")) {
            throw new AppError(
                409,
                "EMAIL_TAKEN",
                "Email is already registered",
            );
        }

        throw error;
    } finally {
        client.release();
    }
}

// LOGIN

export async function login(input: unknown): Promise<AuthResult> {
    const data = validateLoginInput(input);

    const user = await findUserByEmail(pool, data.email);

    if (!user || !user.is_active) {
        throw new AppError(
            401,
            "INVALID_CREDENTIALS",
            "Invalid email or password",
        );
    }

    const passwordValid = await verifyPassword(
        data.password,
        user.password_hash,
    );

    if (!passwordValid) {
        throw new AppError(
            401,
            "INVALID_CREDENTIALS",
            "Invalid email or password",
        );
    }

    const refreshToken = createRefreshToken();
    const tokenHash = hashRefreshToken(refreshToken);
    const expiresAt = createExpiresAt();

    await insertRefreshSession(pool, {
        userId: user.id,
        tokenHash,
        expiresAt,
    });

    return buildAuthResult(user, refreshToken, expiresAt);
}

// REFRESH

export async function refreshAuthSession(
    rawToken: string | null,
): Promise<AuthResult> {
    if (!rawToken) {
        throw new AppError(401, "INVALID_REFRESH", "Invalid refresh token");
    }

    const oldTokenHash = hashRefreshToken(rawToken);

    const client = await pool.connect();

    let transactionOpen = false;
    let invalidRefresh = false;
    let authResult: AuthResult | null = null;

    try {
        await client.query("BEGIN");
        transactionOpen = true;

        const session = await findRefreshSessionByHash(client, oldTokenHash);

        if (!session) {
            invalidRefresh = true;
        } else {
            const user = await findUserById(client, session.user_id);

            const expired =
                new Date(session.expires_at).getTime() <= Date.now();

            if (!user || !user.is_active || expired) {
                await deleteRefreshSessionByHash(client, oldTokenHash);

                invalidRefresh = true;
            } else {
                const newRefreshToken = createRefreshToken();
                const newTokenHash = hashRefreshToken(newRefreshToken);
                const expiresAt = createExpiresAt();

                // Удаляем старую сессию.
                await deleteRefreshSessionByHash(client, oldTokenHash);

                // Создаём новую сессию.
                await insertRefreshSession(client, {
                    userId: user.id,
                    tokenHash: newTokenHash,
                    expiresAt,
                });

                authResult = buildAuthResult(user, newRefreshToken, expiresAt);
            }
        }

        await client.query("COMMIT");
        transactionOpen = false;
    } catch (error) {
        if (transactionOpen) {
            await client.query("ROLLBACK").catch(console.error);
        }

        throw error;
    } finally {
        client.release();
    }

    if (invalidRefresh || !authResult) {
        throw new AppError(401, "INVALID_REFRESH", "Invalid refresh token");
    }

    return authResult;
}

// LOGOUT

export async function logout(rawToken: string | null): Promise<void> {
    if (!rawToken) {
        return;
    }

    const tokenHash = hashRefreshToken(rawToken);

    await deleteRefreshSessionByHash(pool, tokenHash);
}

// CURRENT USER

export async function getActiveUserById(
    userId: number,
): Promise<PublicUser | null> {
    const user = await findUserById(pool, userId);

    if (!user || !user.is_active) {
        return null;
    }

    return toPublicUser(user);
}
