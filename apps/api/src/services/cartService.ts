import { createHash, randomUUID } from "node:crypto";

import type { PoolClient } from "pg";

import pool from "./pool";

import AppError from "../errors/AppError";

import {
    deleteExpiredGuestCartDb,
    findGuestCartDb,
    findGuestCartForUpdateDb,
    createGuestCartDb,
    getOrCreateUserCartDb,
    getCartItemsDb,
    findVariantForUpdateDb,
    findCartItemByVariantForUpdateDb,
    findCartItemForUpdateDb,
    upsertCartItemDb,
    updateCartItemQtyDb,
    deleteCartItemDb,
    mergeCartItemsDb,
    deleteCartDb,
} from "../db/carts";

const CART_TTL_DAYS = 30;
const MAX_CART_QTY = 99;

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface CartItem {
    id: number;
    variantId: number;
    productName: string;
    slug: string;
    sku: string;
    price: number;
    qty: number;
    stock: number;
    imageUrl: string | null;
}

export interface GuestCartSession {
    token: string;
    expiresAt: Date;
}

export interface CartResult {
    items: CartItem[];
    guestSession?: GuestCartSession;
}

interface CartResolution {
    cartId: number;
    guestSession?: GuestCartSession;
}

function hashGuestToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

function isValidGuestToken(token: string | null): token is string {
    return Boolean(token && UUID_REGEX.test(token));
}

function createGuestExpiry(): Date {
    return new Date(Date.now() + CART_TTL_DAYS * 24 * 60 * 60 * 1000);
}

function validationError(): never {
    throw new AppError(422, "VALIDATION_ERROR", "Invalid cart data");
}

function validatePositiveInteger(
    value: unknown,
    max = Number.MAX_SAFE_INTEGER,
): number {
    if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 1 ||
        value > max
    ) {
        return validationError();
    }

    return value;
}

function validateCartBody(body: unknown): { variantId: number; qty: number } {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return validationError();
    }

    const input = body as Record<string, unknown>;

    return {
        variantId: validatePositiveInteger(input.variantId),
        qty: validatePositiveInteger(input.qty, MAX_CART_QTY),
    };
}

function validatePatchBody(body: unknown): { qty: number } {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return validationError();
    }

    const input = body as Record<string, unknown>;

    if (
        typeof input.qty !== "number" ||
        !Number.isSafeInteger(input.qty) ||
        input.qty < 0
    ) {
        return validationError();
    }

    return { qty: input.qty };
}

function validateCartItemId(value: string): number {
    if (!/^\d+$/.test(value)) {
        return validationError();
    }

    return validatePositiveInteger(Number(value));
}

async function inTransaction<T>(
    callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
    const client = await pool.connect();

    let transactionOpen = false;

    try {
        await client.query("BEGIN");
        transactionOpen = true;

        const result = await callback(client);

        await client.query("COMMIT");
        transactionOpen = false;

        return result;
    } catch (error) {
        if (transactionOpen) {
            await client.query("ROLLBACK").catch((rollbackError) => {
                console.error(
                    "Cart transaction rollback failed:",
                    rollbackError,
                );
            });
        }

        throw error;
    } finally {
        client.release();
    }
}

// =========================================
// RESOLVE USER CART
// =========================================

async function resolveUserCart(userId: number): Promise<CartResolution> {
    const cartId = await getOrCreateUserCartDb(pool, userId);

    return { cartId };
}

async function findExistingGuestCart(
    guestToken: string | null,
): Promise<CartResolution | null> {
    if (!isValidGuestToken(guestToken)) {
        return null;
    }

    const existingCart = await findGuestCartDb(
        pool,
        hashGuestToken(guestToken),
    );

    return existingCart ? { cartId: existingCart.id } : null;
}

// =========================================
// FORMAT RESPONSE
// =========================================

async function loadCartItems(cartId: number): Promise<CartItem[]> {
    const rows = await getCartItemsDb(pool, cartId);

    return rows.map((row) => ({
        id: Number(row.id),
        variantId: Number(row.variant_id),
        productName: row.product_name,
        slug: row.slug,
        sku: row.sku,
        price: Number(row.price),
        qty: row.qty,
        stock: row.stock,
        imageUrl: row.image_url,
    }));
}

// =========================================
// GET CART
// =========================================

export async function getCart(
    userId: number | null,
    guestToken: string | null,
): Promise<CartResult> {
    const cart =
        userId !== null
            ? await resolveUserCart(userId)
            : await findExistingGuestCart(guestToken);

    if (!cart) {
        return { items: [] };
    }

    const items = await loadCartItems(cart.cartId);

    return {
        items,
        guestSession: cart.guestSession,
    };
}

// =========================================
// ADD ITEM
// =========================================

export async function addCartItem(
    userId: number | null,
    guestToken: string | null,
    body: unknown,
): Promise<CartResult> {
    const input = validateCartBody(body);

    let cartId: number | null = null;
    let guestTokenHash: string | null = null;
    let guestSession: GuestCartSession | undefined;

    if (userId !== null) {
        cartId = (await resolveUserCart(userId)).cartId;
    } else {
        const token = isValidGuestToken(guestToken) ? guestToken : randomUUID();
        guestTokenHash = hashGuestToken(token);

        await deleteExpiredGuestCartDb(pool, guestTokenHash);

        const existingCart = await findGuestCartDb(pool, guestTokenHash);
        cartId = existingCart?.id ?? null;

        if (cartId === null) {
            guestSession = {
                token,
                expiresAt: createGuestExpiry(),
            };
        }
    }

    const resolvedCartId = await inTransaction(async (client) => {
        let targetCartId = cartId;

        // Lock existing cart and variant to prevent concurrent mutations.
        if (targetCartId !== null) {
            const lockedCart = await client.query(
                `SELECT id FROM carts WHERE id = $1 FOR UPDATE`,
                [targetCartId],
            );
            if (lockedCart.rows.length === 0) {
                throw new AppError(
                    409,
                    "CART_UNAVAILABLE",
                    "Cart is no longer available",
                );
            }
        }

        const variant = await findVariantForUpdateDb(client, input.variantId);

        if (!variant) {
            throw new AppError(
                404,
                "VARIANT_NOT_FOUND",
                "Product variant not found",
            );
        }

        if (variant.status !== "active") {
            throw new AppError(
                409,
                "PRODUCT_NOT_ACTIVE",
                "Product is not active",
            );
        }

        if (targetCartId === null) {
            if (guestTokenHash === null || guestSession === undefined) {
                throw new AppError(
                    500,
                    "CART_UNAVAILABLE",
                    "Cart is no longer available",
                );
            }

            targetCartId = await createGuestCartDb(
                client,
                guestTokenHash,
                guestSession.expiresAt,
            );
        }

        const existing = await findCartItemByVariantForUpdateDb(
            client,
            targetCartId,
            input.variantId,
        );

        const nextQty = (existing?.qty ?? 0) + input.qty;

        if (nextQty > MAX_CART_QTY) {
            throw new AppError(
                422,
                "CART_QTY_LIMIT",
                `Cart quantity cannot exceed ${MAX_CART_QTY}`,
            );
        }

        if (nextQty > variant.stock) {
            throw new AppError(422, "STOCK_INSUFFICIENT", "Not enough stock");
        }

        await upsertCartItemDb(client, targetCartId, input.variantId, nextQty);

        return targetCartId;
    });

    return {
        items: await loadCartItems(resolvedCartId),
        guestSession,
    };
}

// =========================================
// UPDATE ITEM
// =========================================

export async function updateCartItem(
    userId: number | null,
    guestToken: string | null,
    rawItemId: string,
    body: unknown,
): Promise<CartResult> {
    const itemId = validateCartItemId(rawItemId);
    const input = validatePatchBody(body);

    const cart =
        userId !== null
            ? await resolveUserCart(userId)
            : await findExistingGuestCart(guestToken);

    if (!cart) {
        throw new AppError(
            404,
            "CART_ITEM_NOT_FOUND",
            "Cart item not found",
        );
    }

    await inTransaction(async (client) => {
        const lockedCart = await client.query(
            `SELECT id FROM carts WHERE id = $1 FOR UPDATE`,
            [cart.cartId],
        );
        if (lockedCart.rows.length === 0) {
            throw new AppError(
                409,
                "CART_UNAVAILABLE",
                "Cart is no longer available",
            );
        }

        const item = await findCartItemForUpdateDb(client, cart.cartId, itemId);

        if (!item) {
            throw new AppError(
                404,
                "CART_ITEM_NOT_FOUND",
                "Cart item not found",
            );
        }

        if (input.qty > MAX_CART_QTY && input.qty >= item.qty) {
            return validationError();
        }

        if (input.qty === 0) {
            await deleteCartItemDb(client, cart.cartId, itemId);

            return;
        }

        if (item.status !== "active") {
            throw new AppError(
                409,
                "PRODUCT_NOT_ACTIVE",
                "Product is not active",
            );
        }

        if (input.qty > item.stock) {
            throw new AppError(422, "STOCK_INSUFFICIENT", "Not enough stock");
        }

        await updateCartItemQtyDb(client, cart.cartId, itemId, input.qty);
    });

    return {
        items: await loadCartItems(cart.cartId),
        guestSession: cart.guestSession,
    };
}

// =========================================
// DELETE ITEM
// =========================================

export async function removeCartItem(
    userId: number | null,
    guestToken: string | null,
    rawItemId: string,
): Promise<CartResult> {
    const itemId = validateCartItemId(rawItemId);

    const cart =
        userId !== null
            ? await resolveUserCart(userId)
            : await findExistingGuestCart(guestToken);

    if (!cart) {
        throw new AppError(
            404,
            "CART_ITEM_NOT_FOUND",
            "Cart item not found",
        );
    }

    await inTransaction(async (client) => {
        const lockedCart = await client.query(
            `SELECT id FROM carts WHERE id = $1 FOR UPDATE`,
            [cart.cartId],
        );
        if (lockedCart.rows.length === 0) {
            throw new AppError(
                409,
                "CART_UNAVAILABLE",
                "Cart is no longer available",
            );
        }

        const deleted = await deleteCartItemDb(client, cart.cartId, itemId);
        if (!deleted) {
            throw new AppError(
                404,
                "CART_ITEM_NOT_FOUND",
                "Cart item not found",
            );
        }
    });

    return {
        items: await loadCartItems(cart.cartId),
        guestSession: cart.guestSession,
    };
}

// =========================================
// MERGE GUEST CART INTO USER CART
// =========================================

export async function mergeGuestCartIntoUser(
    userId: number,
    rawGuestToken: string | null,
): Promise<void> {
    if (!isValidGuestToken(rawGuestToken)) {
        return;
    }

    const tokenHash = hashGuestToken(rawGuestToken);

    await inTransaction(async (client) => {
        const guestCart = await findGuestCartForUpdateDb(client, tokenHash);

        if (!guestCart) {
            return;
        }

        const userCartId = await getOrCreateUserCartDb(client, userId);

        // Merge items.
        // Same variants are combined.
        // Quantity is capped at current stock.

        await mergeCartItemsDb(client, userCartId, guestCart.id);

        // Delete guest cart and its old items.

        await deleteCartDb(client, guestCart.id);
    });
}

// =========================================
// CART LOOKUP FOR CHECKOUT (does not create an empty cart)
// =========================================

export async function findCartIdForCheckout(
    userId: number | null,
    guestToken: string | null,
): Promise<number> {
    if (userId !== null) {
        const result = await pool.query<{ id: number | string }>(
            `SELECT id FROM carts WHERE user_id = $1 LIMIT 1`,
            [userId],
        );

        if (!result.rows[0]) {
            throw new AppError(422, "CART_EMPTY", "Cart is empty");
        }

        return Number(result.rows[0].id);
    }

    if (!isValidGuestToken(guestToken)) {
        throw new AppError(422, "CART_EMPTY", "Cart is empty");
    }

    const cart = await findGuestCartDb(pool, hashGuestToken(guestToken));

    if (!cart) {
        throw new AppError(422, "CART_EMPTY", "Cart is empty");
    }

    return Number(cart.id);
}
