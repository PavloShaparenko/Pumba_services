import type { PoolClient } from "pg";

import pool from "./pool";
import AppError from "../errors/AppError";
import { findCartIdForCheckout } from "./cartService";
import {
    assertOrderTransition,
    ORDER_STATUSES,
    type OrderStatus,
} from "../domain/orderStatus";

interface CheckoutData {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    deliveryMethod: "pickup" | "courier" | "nova_poshta";
    deliveryPayload: Record<string, string>;
    paymentMethod: "cod";
    comment: string | null;
}

interface LockedCartItem {
    variant_id: string | number;
    product_name: string;
    sku: string;
    price: string | number;
    qty: number;
    stock: number;
    status: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, maxLength: number): string {
    if (typeof value !== "string") {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid checkout data");
    }

    const result = value.trim();
    if (!result || result.length > maxLength) {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid checkout data");
    }

    return result;
}

function optionalText(value: unknown, maxLength: number): string | null {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value !== "string" || value.trim().length > maxLength) {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid checkout data");
    }
    return value.trim() || null;
}

function validateCheckoutInput(raw: unknown): CheckoutData {
    if (!isObject(raw)) {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid checkout data");
    }

    const contactSource = isObject(raw.contacts)
        ? raw.contacts
        : isObject(raw.customer)
          ? raw.customer
          : raw;

    const customerName = requiredText(
        contactSource.name ?? contactSource.customerName,
        100,
    );
    const customerEmail = requiredText(
        contactSource.email ?? contactSource.customerEmail,
        254,
    ).toLowerCase();
    const customerPhone = requiredText(
        contactSource.phone ?? contactSource.customerPhone,
        32,
    );

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid email address");
    }

    const deliveryMethod = raw.deliveryMethod;
    if (
        deliveryMethod !== "pickup" &&
        deliveryMethod !== "courier" &&
        deliveryMethod !== "nova_poshta"
    ) {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid delivery method");
    }

    const payloadSource = raw.payload ?? raw.deliveryPayload ?? {};
    if (!isObject(payloadSource)) {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid delivery payload");
    }

    const deliveryPayload: Record<string, string> = {};
    for (const key of [
        "city",
        "street",
        "building",
        "apartment",
        "novaPoshta",
    ]) {
        const value = payloadSource[key];
        if (value !== undefined && value !== null && value !== "") {
            if (typeof value !== "string" || value.trim().length > 200) {
                throw new AppError(
                    422,
                    "VALIDATION_ERROR",
                    "Invalid delivery payload",
                );
            }
            deliveryPayload[key] = value.trim();
        }
    }

    if (
        deliveryMethod === "courier" &&
        (!deliveryPayload.city || !deliveryPayload.street)
    ) {
        throw new AppError(
            422,
            "VALIDATION_ERROR",
            "City and street are required for courier delivery",
        );
    }

    if (
        deliveryMethod === "nova_poshta" &&
        (!deliveryPayload.city || !deliveryPayload.novaPoshta)
    ) {
        throw new AppError(
            422,
            "VALIDATION_ERROR",
            "City and Nova Poshta branch are required",
        );
    }

    const paymentMethod = raw.paymentMethod ?? "cod";
    if (paymentMethod !== "cod") {
        throw new AppError(
            422,
            "VALIDATION_ERROR",
            "Only cash on delivery is available",
        );
    }

    const comment = optionalText(raw.comment, 1000);

    return {
        customerName,
        customerEmail,
        customerPhone,
        deliveryMethod,
        deliveryPayload,
        paymentMethod: "cod",
        comment,
    };
}

function moneyToCents(value: string | number): number {
    const text = String(value);
    const [whole, fraction = ""] = text.split(".");
    return Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
}

function centsToMoney(cents: number): string {
    return (cents / 100).toFixed(2);
}

async function rollback(client: PoolClient): Promise<void> {
    await client.query("ROLLBACK").catch((error) => {
        console.error("Order transaction rollback failed:", error);
    });
}

export async function createOrder(
    userId: number | null,
    guestToken: string | null,
    rawInput: unknown,
) {
    const input = validateCheckoutInput(rawInput);
    const cartId = await findCartIdForCheckout(userId, guestToken);
    const client = await pool.connect();
    let transactionOpen = false;

    try {
        await client.query("BEGIN");
        transactionOpen = true;

        const cartResult = await client.query(
            `SELECT id FROM carts WHERE id = $1 FOR UPDATE`,
            [cartId],
        );
        if (cartResult.rows.length === 0) {
            throw new AppError(422, "CART_EMPTY", "Cart is empty");
        }

        const cartItemsResult = await client.query<LockedCartItem>(
            `
                SELECT
                    ci.variant_id,
                    ci.qty,
                    pv.sku,
                    pv.price,
                    pv.stock,
                    p.name AS product_name,
                    p.status
                FROM cart_items ci
                JOIN product_variants pv ON pv.id = ci.variant_id
                JOIN products p ON p.id = pv.product_id
                WHERE ci.cart_id = $1
                ORDER BY pv.id
                FOR UPDATE OF ci, pv, p
            `,
            [cartId],
        );

        const cartItems = cartItemsResult.rows;
        if (cartItems.length === 0) {
            throw new AppError(422, "CART_EMPTY", "Cart is empty");
        }

        let itemsTotalCents = 0;
        for (const item of cartItems) {
            if (item.status !== "active") {
                throw new AppError(
                    409,
                    "PRODUCT_NOT_ACTIVE",
                    `Product '${item.product_name}' is not active`,
                );
            }

            if (item.qty > item.stock) {
                throw new AppError(
                    422,
                    "STOCK_INSUFFICIENT",
                    `Not enough stock for '${item.product_name}'`,
                );
            }

            itemsTotalCents += moneyToCents(item.price) * item.qty;
        }

        // The shipping price is zero in this MVP. It can be moved to a delivery
        // pricing service later without changing the order snapshot structure.
        const deliveryTotalCents = 0;
        const grandTotalCents = itemsTotalCents + deliveryTotalCents;

        const orderResult = await client.query<{
            id: string | number;
            number: string;
            status: string;
            grand_total: string | number;
        }>(
            `
                INSERT INTO orders (
                    user_id,
                    customer_name,
                    customer_email,
                    customer_phone,
                    delivery_method,
                    delivery_payload,
                    payment_method,
                    comment,
                    items_total,
                    delivery_total,
                    grand_total
                )
                VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11)
                RETURNING id, number, status, grand_total
            `,
            [
                userId,
                input.customerName,
                input.customerEmail,
                input.customerPhone,
                input.deliveryMethod,
                JSON.stringify(input.deliveryPayload),
                input.paymentMethod,
                input.comment,
                centsToMoney(itemsTotalCents),
                centsToMoney(deliveryTotalCents),
                centsToMoney(grandTotalCents),
            ],
        );

        const order = orderResult.rows[0];
        const responseItems: Array<{
            variantId: number;
            productName: string;
            sku: string;
            price: number;
            qty: number;
            lineTotal: number;
        }> = [];

        for (const item of cartItems) {
            const variantId = Number(item.variant_id);
            const stockUpdate = await client.query(
                `
                    UPDATE product_variants
                    SET stock = stock - $2
                    WHERE id = $1 AND stock >= $2
                    RETURNING id
                `,
                [variantId, item.qty],
            );

            if (stockUpdate.rows.length === 0) {
                throw new AppError(
                    422,
                    "STOCK_INSUFFICIENT",
                    `Not enough stock for '${item.product_name}'`,
                );
            }

            await client.query(
                `
                    INSERT INTO order_items (
                        order_id,
                        variant_id,
                        product_name,
                        sku,
                        price,
                        qty
                    )
                    VALUES ($1, $2, $3, $4, $5, $6)
                `,
                [
                    order.id,
                    variantId,
                    item.product_name,
                    item.sku,
                    String(item.price),
                    item.qty,
                ],
            );

            const priceCents = moneyToCents(item.price);
            responseItems.push({
                variantId,
                productName: item.product_name,
                sku: item.sku,
                price: priceCents / 100,
                qty: item.qty,
                lineTotal: (priceCents * item.qty) / 100,
            });
        }

        await client.query(
            `
                INSERT INTO order_status_history (order_id, from_status, to_status, changed_by)
                VALUES ($1, NULL, 'new', $2)
            `,
            [order.id, userId],
        );

        await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [
            cartId,
        ]);

        await client.query("COMMIT");
        transactionOpen = false;

        return {
            id: Number(order.id),
            number: order.number,
            status: order.status,
            grandTotal: Number(order.grand_total),
            items: responseItems,
        };
    } catch (error) {
        if (transactionOpen) await rollback(client);
        throw error;
    } finally {
        client.release();
    }
}

function parseOrderId(rawId: string): number {
    if (!/^\d+$/.test(rawId)) {
        throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id < 1) {
        throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    return id;
}

async function getOrderItems(orderId: number) {
    const result = await pool.query<{
        id: string | number;
        variant_id: string | number | null;
        product_name: string;
        sku: string;
        price: string | number;
        qty: number;
    }>(
        `
            SELECT id, variant_id, product_name, sku, price, qty
            FROM order_items
            WHERE order_id = $1
            ORDER BY id
        `,
        [orderId],
    );

    return result.rows.map((item) => ({
        id: Number(item.id),
        variantId: item.variant_id === null ? null : Number(item.variant_id),
        productName: item.product_name,
        sku: item.sku,
        price: Number(item.price),
        qty: item.qty,
        lineTotal: Number(item.price) * item.qty,
    }));
}

export async function getMyOrders(userId: number) {
    const result = await pool.query(
        `
            SELECT
                o.id,
                o.number,
                o.status,
                o.grand_total,
                o.created_at,
                COUNT(oi.id)::int AS items_count
            FROM orders o
            LEFT JOIN order_items oi ON oi.order_id = o.id
            WHERE o.user_id = $1
            GROUP BY o.id
            ORDER BY o.created_at DESC, o.id DESC
        `,
        [userId],
    );

    return result.rows.map((order) => ({
        id: Number(order.id),
        number: order.number,
        status: order.status,
        grandTotal: Number(order.grand_total),
        itemsCount: order.items_count,
        createdAt: order.created_at,
    }));
}

export async function getMyOrder(userId: number, rawId: string) {
    const id = parseOrderId(rawId);
    const result = await pool.query(
        `
            SELECT
                id, number, status,
                customer_name, customer_email, customer_phone,
                delivery_method, delivery_payload,
                payment_method, comment,
                items_total, delivery_total, grand_total,
                created_at, updated_at
            FROM orders
            WHERE id = $1 AND user_id = $2
            LIMIT 1
        `,
        [id, userId],
    );

    const order = result.rows[0];
    if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");

    return {
        id: Number(order.id),
        number: order.number,
        status: order.status,
        customer: {
            name: order.customer_name,
            email: order.customer_email,
            phone: order.customer_phone,
        },
        deliveryMethod: order.delivery_method,
        deliveryPayload: order.delivery_payload,
        paymentMethod: order.payment_method,
        comment: order.comment,
        itemsTotal: Number(order.items_total),
        deliveryTotal: Number(order.delivery_total),
        grandTotal: Number(order.grand_total),
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        items: await getOrderItems(id),
    };
}

export async function getAdminOrders(rawStatus?: string) {
    if (rawStatus && !ORDER_STATUSES.includes(rawStatus as OrderStatus)) {
        throw new AppError(422, "VALIDATION_ERROR", "Unknown order status");
    }

    const values: unknown[] = [];
    let where = "";
    if (rawStatus) {
        values.push(rawStatus);
        where = `WHERE o.status = $1`;
    }

    const result = await pool.query(
        `
            SELECT
                o.id,
                o.number,
                o.status,
                o.customer_name,
                o.customer_email,
                o.customer_phone,
                o.delivery_method,
                o.payment_method,
                o.grand_total,
                o.created_at,
                COUNT(oi.id)::int AS items_count
            FROM orders o
            LEFT JOIN order_items oi ON oi.order_id = o.id
            ${where}
            GROUP BY o.id
            ORDER BY o.created_at DESC, o.id DESC
            LIMIT 200
        `,
        values,
    );

    return result.rows.map((order) => ({
        id: Number(order.id),
        number: order.number,
        status: order.status,
        customer: {
            name: order.customer_name,
            email: order.customer_email,
            phone: order.customer_phone,
        },
        deliveryMethod: order.delivery_method,
        paymentMethod: order.payment_method,
        grandTotal: Number(order.grand_total),
        itemsCount: order.items_count,
        createdAt: order.created_at,
    }));
}

export async function changeOrderStatus(
    rawId: string,
    toStatus: unknown,
    changedBy: number,
) {
    const orderId = parseOrderId(rawId);
    if (typeof toStatus !== "string") {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid order status");
    }

    const client = await pool.connect();
    let transactionOpen = false;

    try {
        await client.query("BEGIN");
        transactionOpen = true;

        const orderResult = await client.query<{ status: string }>(
            `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
            [orderId],
        );
        const order = orderResult.rows[0];
        if (!order)
            throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");

        assertOrderTransition(order.status, toStatus);

        if (toStatus === "cancelled") {
            const itemsResult = await client.query<{
                variant_id: string | number | null;
                qty: number;
            }>(
                `SELECT variant_id, qty FROM order_items WHERE order_id = $1 ORDER BY variant_id`,
                [orderId],
            );

            for (const item of itemsResult.rows) {
                if (item.variant_id !== null) {
                    await client.query(
                        `UPDATE product_variants SET stock = stock + $2 WHERE id = $1`,
                        [Number(item.variant_id), item.qty],
                    );
                }
            }
        }

        const updated = await client.query(
            `UPDATE orders SET status = $2 WHERE id = $1 RETURNING id, number, status, grand_total, updated_at`,
            [orderId, toStatus],
        );

        await client.query(
            `
                INSERT INTO order_status_history (order_id, from_status, to_status, changed_by)
                VALUES ($1, $2, $3, $4)
            `,
            [orderId, order.status, toStatus, changedBy],
        );

        await client.query("COMMIT");
        transactionOpen = false;

        const row = updated.rows[0];
        return {
            id: Number(row.id),
            number: row.number,
            status: row.status,
            grandTotal: Number(row.grand_total),
            updatedAt: row.updated_at,
        };
    } catch (error) {
        if (transactionOpen) await rollback(client);
        throw error;
    } finally {
        client.release();
    }
}
