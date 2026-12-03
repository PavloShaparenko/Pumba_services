import type { PoolClient } from "pg";

import pool from "./pool";
import AppError from "../errors/AppError";

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalid(message = "Invalid admin data"): never {
    throw new AppError(422, "VALIDATION_ERROR", message);
}

function positiveId(value: unknown, field: string): number {
    const id = typeof value === "number" ? value : Number(value);
    if (!Number.isSafeInteger(id) || id < 1)
        invalid(`${field} must be a positive integer`);
    return id;
}

function requiredString(
    value: unknown,
    field: string,
    maxLength: number,
): string {
    if (typeof value !== "string") invalid(`${field} is required`);
    const result = value.trim();
    if (!result || result.length > maxLength) invalid(`${field} is invalid`);
    return result;
}

function nullableString(
    value: unknown,
    field: string,
    maxLength: number,
): string | null {
    if (value === null || value === "") return null;
    if (typeof value !== "string" || value.trim().length > maxLength)
        invalid(`${field} is invalid`);
    return value.trim();
}

function validateSlug(value: unknown): string {
    const slug = requiredString(value, "slug", 160);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        invalid(
            "slug must contain lowercase latin letters, numbers and hyphens",
        );
    }
    return slug;
}

function validateMoney(value: unknown, field: string): number {
    if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 9_999_999_999.99
    ) {
        invalid(`${field} must be a non-negative number`);
    }
    return Math.round(value * 100) / 100;
}

function validateStock(value: unknown): number {
    if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0 ||
        value > 2_000_000_000
    ) {
        invalid("stock must be a non-negative integer");
    }
    return value;
}

function validateProductStatus(
    value: unknown,
): "draft" | "active" | "archived" {
    if (value !== "draft" && value !== "active" && value !== "archived") {
        invalid("Invalid product status");
    }
    return value;
}

function mapUniqueError(error: unknown, target: "slug" | "sku"): never {
    if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: string }).code === "23505"
    ) {
        if (target === "slug") {
            throw new AppError(
                409,
                "PRODUCT_SLUG_TAKEN",
                "Product slug is already in use",
            );
        }
        throw new AppError(409, "SKU_TAKEN", "SKU is already in use");
    }
    throw error;
}

async function rollback(client: PoolClient): Promise<void> {
    await client
        .query("ROLLBACK")
        .catch((error) =>
            console.error("Admin transaction rollback failed:", error),
        );
}

async function assertCategoryAndBrand(
    categoryId: number,
    brandId: number | null,
): Promise<void> {
    const category = await pool.query(
        `SELECT id FROM categories WHERE id = $1 AND is_active = TRUE`,
        [categoryId],
    );
    if (!category.rows[0]) {
        throw new AppError(
            422,
            "CATEGORY_NOT_FOUND",
            "Active category not found",
        );
    }

    if (brandId !== null) {
        const brand = await pool.query(
            `SELECT id FROM brands WHERE id = $1 AND is_active = TRUE`,
            [brandId],
        );
        if (!brand.rows[0]) {
            throw new AppError(
                422,
                "BRAND_NOT_FOUND",
                "Active brand not found",
            );
        }
    }
}

export async function createProduct(raw: unknown) {
    if (!isObject(raw)) invalid();

    const name = requiredString(raw.name, "name", 250);
    const slug = validateSlug(raw.slug);
    const categoryId = positiveId(raw.categoryId, "categoryId");
    const brandId =
        raw.brandId === undefined || raw.brandId === null || raw.brandId === ""
            ? null
            : positiveId(raw.brandId, "brandId");
    const description = nullableString(raw.description, "description", 20_000);
    const status =
        raw.status === undefined ? "draft" : validateProductStatus(raw.status);

    // Products are created as drafts. Add at least one default variant first,
    // then activate the product with PATCH /admin/products/:id.
    if (status === "active") {
        invalid(
            "Create the product as draft, add a default variant, then activate it",
        );
    }

    await assertCategoryAndBrand(categoryId, brandId);

    try {
        const result = await pool.query(
            `
                INSERT INTO products (category_id, brand_id, name, slug, description, status)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id, category_id, brand_id, name, slug, description, status, created_at, updated_at
            `,
            [categoryId, brandId, name, slug, description, status],
        );
        const row = result.rows[0];
        return {
            id: Number(row.id),
            categoryId: Number(row.category_id),
            brandId: row.brand_id === null ? null : Number(row.brand_id),
            name: row.name,
            slug: row.slug,
            description: row.description,
            status: row.status,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    } catch (error) {
        mapUniqueError(error, "slug");
    }
}

export async function updateProduct(rawId: string, raw: unknown) {
    const productId = positiveId(rawId, "id");
    if (!isObject(raw)) invalid();

    const currentResult = await pool.query(
        `SELECT category_id, brand_id, name, slug, description, status FROM products WHERE id = $1`,
        [productId],
    );
    const current = currentResult.rows[0];
    if (!current)
        throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");

    const name =
        raw.name === undefined
            ? current.name
            : requiredString(raw.name, "name", 250);
    const slug = raw.slug === undefined ? current.slug : validateSlug(raw.slug);
    const categoryId =
        raw.categoryId === undefined
            ? Number(current.category_id)
            : positiveId(raw.categoryId, "categoryId");
    const brandId =
        raw.brandId === undefined
            ? current.brand_id === null
                ? null
                : Number(current.brand_id)
            : raw.brandId === null || raw.brandId === ""
              ? null
              : positiveId(raw.brandId, "brandId");
    const description =
        raw.description === undefined
            ? current.description
            : nullableString(raw.description, "description", 20_000);
    const status =
        raw.status === undefined
            ? current.status
            : validateProductStatus(raw.status);

    await assertCategoryAndBrand(categoryId, brandId);

    if (status === "active") {
        const variantCheck = await pool.query(
            `
                SELECT
                    COUNT(*)::int AS variant_count,
                    COUNT(*) FILTER (WHERE is_default)::int AS default_count
                FROM product_variants
                WHERE product_id = $1
            `,
            [productId],
        );
        if (
            variantCheck.rows[0].variant_count < 1 ||
            variantCheck.rows[0].default_count !== 1
        ) {
            throw new AppError(
                409,
                "DEFAULT_VARIANT_REQUIRED",
                "An active product must have at least one variant and exactly one default variant",
            );
        }
    }

    try {
        const result = await pool.query(
            `
                UPDATE products
                SET category_id = $2,
                    brand_id = $3,
                    name = $4,
                    slug = $5,
                    description = $6,
                    status = $7
                WHERE id = $1
                RETURNING id, category_id, brand_id, name, slug, description, status, created_at, updated_at
            `,
            [productId, categoryId, brandId, name, slug, description, status],
        );
        const row = result.rows[0];
        return {
            id: Number(row.id),
            categoryId: Number(row.category_id),
            brandId: row.brand_id === null ? null : Number(row.brand_id),
            name: row.name,
            slug: row.slug,
            description: row.description,
            status: row.status,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    } catch (error) {
        mapUniqueError(error, "slug");
    }
}

export async function createProductVariant(productIdRaw: string, raw: unknown) {
    const productId = positiveId(productIdRaw, "productId");
    if (!isObject(raw)) invalid();

    const sku = requiredString(raw.sku, "sku", 100);
    const price = validateMoney(raw.price, "price");
    const oldPrice =
        raw.oldPrice === undefined ||
        raw.oldPrice === null ||
        raw.oldPrice === ""
            ? null
            : validateMoney(raw.oldPrice, "oldPrice");
    const stock = raw.stock === undefined ? 0 : validateStock(raw.stock);
    const requestedDefault =
        raw.isDefault === undefined ? false : raw.isDefault;
    if (typeof requestedDefault !== "boolean")
        invalid("isDefault must be boolean");
    if (oldPrice !== null && oldPrice < price)
        invalid("oldPrice cannot be lower than price");

    const client = await pool.connect();
    let transactionOpen = false;
    try {
        await client.query("BEGIN");
        transactionOpen = true;

        const product = await client.query(
            `SELECT id FROM products WHERE id = $1 FOR UPDATE`,
            [productId],
        );
        if (!product.rows[0])
            throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");

        const countResult = await client.query(
            `SELECT COUNT(*)::int AS count FROM product_variants WHERE product_id = $1`,
            [productId],
        );
        const isFirst = countResult.rows[0].count === 0;
        const isDefault = isFirst || requestedDefault;

        if (isDefault) {
            await client.query(
                `UPDATE product_variants SET is_default = FALSE WHERE product_id = $1`,
                [productId],
            );
        }

        const result = await client.query(
            `
                INSERT INTO product_variants (product_id, sku, price, old_price, stock, is_default)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id, product_id, sku, price, old_price, stock, is_default, created_at, updated_at
            `,
            [productId, sku, price, oldPrice, stock, isDefault],
        );

        await client.query("COMMIT");
        transactionOpen = false;
        const row = result.rows[0];
        return {
            id: Number(row.id),
            productId: Number(row.product_id),
            sku: row.sku,
            price: Number(row.price),
            oldPrice: row.old_price === null ? null : Number(row.old_price),
            stock: row.stock,
            isDefault: row.is_default,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    } catch (error) {
        if (transactionOpen) await rollback(client);
        mapUniqueError(error, "sku");
    } finally {
        client.release();
    }
}

export async function updateProductVariant(rawId: string, raw: unknown) {
    const variantId = positiveId(rawId, "id");
    if (!isObject(raw)) invalid();

    const client = await pool.connect();
    let transactionOpen = false;
    try {
        await client.query("BEGIN");
        transactionOpen = true;

        const ownerResult = await client.query(
            `SELECT product_id FROM product_variants WHERE id = $1`,
            [variantId],
        );
        if (!ownerResult.rows[0]) {
            throw new AppError(
                404,
                "VARIANT_NOT_FOUND",
                "Product variant not found",
            );
        }
        const productId = Number(ownerResult.rows[0].product_id);

        // Lock the parent first, matching the create-variant lock order.
        await client.query(`SELECT id FROM products WHERE id = $1 FOR UPDATE`, [
            productId,
        ]);

        const currentResult = await client.query(
            `SELECT id, product_id, sku, price, old_price, stock, is_default FROM product_variants WHERE id = $1 FOR UPDATE`,
            [variantId],
        );
        const current = currentResult.rows[0];
        if (!current)
            throw new AppError(
                404,
                "VARIANT_NOT_FOUND",
                "Product variant not found",
            );
        const sku =
            raw.sku === undefined
                ? current.sku
                : requiredString(raw.sku, "sku", 100);
        const price =
            raw.price === undefined
                ? Number(current.price)
                : validateMoney(raw.price, "price");
        const oldPrice =
            raw.oldPrice === undefined
                ? current.old_price === null
                    ? null
                    : Number(current.old_price)
                : raw.oldPrice === null || raw.oldPrice === ""
                  ? null
                  : validateMoney(raw.oldPrice, "oldPrice");
        const stock =
            raw.stock === undefined ? current.stock : validateStock(raw.stock);
        const isDefault =
            raw.isDefault === undefined ? current.is_default : raw.isDefault;

        if (typeof isDefault !== "boolean")
            invalid("isDefault must be boolean");
        if (oldPrice !== null && oldPrice < price)
            invalid("oldPrice cannot be lower than price");

        if (isDefault) {
            await client.query(
                `UPDATE product_variants SET is_default = FALSE WHERE product_id = $1 AND id <> $2`,
                [productId, variantId],
            );
        } else if (current.is_default) {
            const otherDefault = await client.query(
                `SELECT id FROM product_variants WHERE product_id = $1 AND id <> $2 AND is_default = TRUE LIMIT 1`,
                [productId, variantId],
            );
            if (!otherDefault.rows[0]) {
                throw new AppError(
                    409,
                    "DEFAULT_VARIANT_REQUIRED",
                    "A product must keep one default variant",
                );
            }
        }

        const result = await client.query(
            `
                UPDATE product_variants
                SET sku = $2, price = $3, old_price = $4, stock = $5, is_default = $6
                WHERE id = $1
                RETURNING id, product_id, sku, price, old_price, stock, is_default, created_at, updated_at
            `,
            [variantId, sku, price, oldPrice, stock, isDefault],
        );

        await client.query("COMMIT");
        transactionOpen = false;
        const row = result.rows[0];
        return {
            id: Number(row.id),
            productId: Number(row.product_id),
            sku: row.sku,
            price: Number(row.price),
            oldPrice: row.old_price === null ? null : Number(row.old_price),
            stock: row.stock,
            isDefault: row.is_default,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
        };
    } catch (error) {
        if (transactionOpen) await rollback(client);
        mapUniqueError(error, "sku");
    } finally {
        client.release();
    }
}

export async function addProductImage(productIdRaw: string, raw: unknown) {
    const productId = positiveId(productIdRaw, "productId");
    if (!isObject(raw)) invalid();

    const url = requiredString(raw.url, "url", 2000);
    let parsedUrl: URL;
    try {
        parsedUrl = new URL(url);
    } catch {
        invalid("url must be an absolute HTTP or HTTPS URL");
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        invalid("url must use HTTP or HTTPS");
    }
    const alt = nullableString(raw.alt, "alt", 500);
    const variantId =
        raw.variantId === undefined ||
        raw.variantId === null ||
        raw.variantId === ""
            ? null
            : positiveId(raw.variantId, "variantId");

    const product = await pool.query(`SELECT id FROM products WHERE id = $1`, [
        productId,
    ]);
    if (!product.rows[0])
        throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");

    if (variantId !== null) {
        const variant = await pool.query(
            `SELECT id FROM product_variants WHERE id = $1 AND product_id = $2`,
            [variantId, productId],
        );
        if (!variant.rows[0]) {
            throw new AppError(
                404,
                "VARIANT_NOT_FOUND",
                "Variant does not belong to this product",
            );
        }
    }

    const maxSort = await pool.query(
        `
            SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort
            FROM product_images
            WHERE ${variantId === null ? "product_id = $1 AND variant_id IS NULL" : "variant_id = $1 AND product_id IS NULL"}
        `,
        [variantId === null ? productId : variantId],
    );

    const result = await pool.query(
        `
            INSERT INTO product_images (product_id, variant_id, url, alt, sort_order)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, product_id, variant_id, url, alt, sort_order
        `,
        [
            variantId === null ? productId : null,
            variantId,
            url,
            alt,
            maxSort.rows[0].next_sort,
        ],
    );
    const row = result.rows[0];
    return {
        id: Number(row.id),
        productId: row.product_id === null ? null : Number(row.product_id),
        variantId: row.variant_id === null ? null : Number(row.variant_id),
        url: row.url,
        alt: row.alt,
        sortOrder: row.sort_order,
    };
}

interface AttributeWriteInput {
    attributeId: number;
    optionId: number | null;
    valueNumber: number | null;
    valueText: string | null;
    valueBool: boolean | null;
}

function parseAttributeItems(raw: unknown): unknown[] {
    if (!isObject(raw) || !Array.isArray(raw.items)) {
        invalid("Body must contain an items array");
    }
    if (raw.items.length > 100) invalid("Too many attribute values");
    return raw.items;
}

async function validateAndResolveAttribute(
    client: PoolClient,
    categoryId: number,
    rawItem: unknown,
    expectedVariant: boolean,
): Promise<AttributeWriteInput> {
    if (!isObject(rawItem)) invalid("Invalid attribute item");
    const attributeId = positiveId(rawItem.attributeId, "attributeId");

    const attributeResult = await client.query(
        `
            SELECT a.id, a.type
            FROM attributes a
            JOIN category_attributes ca ON ca.attribute_id = a.id
            WHERE a.id = $1
              AND ca.category_id = $2
              AND ca.is_variant = $3
        `,
        [attributeId, categoryId, expectedVariant],
    );
    const attribute = attributeResult.rows[0];
    if (!attribute) {
        invalid(
            "Attribute is not assigned to this category or has the wrong level",
        );
    }

    let optionId: number | null = null;
    const rawOptionId = rawItem.optionId;
    const rawOptionSlug = rawItem.optionSlug;
    if (
        rawOptionId !== undefined &&
        rawOptionId !== null &&
        rawOptionId !== ""
    ) {
        optionId = positiveId(rawOptionId, "optionId");
    } else if (
        rawOptionSlug !== undefined &&
        rawOptionSlug !== null &&
        rawOptionSlug !== ""
    ) {
        const optionSlug = requiredString(rawOptionSlug, "optionSlug", 120);
        const optionResult = await client.query(
            `SELECT id FROM attribute_options WHERE attribute_id = $1 AND slug = $2`,
            [attributeId, optionSlug],
        );
        if (!optionResult.rows[0]) invalid("Unknown attribute option");
        optionId = Number(optionResult.rows[0].id);
    }

    if (optionId !== null) {
        const optionResult = await client.query(
            `SELECT id FROM attribute_options WHERE id = $1 AND attribute_id = $2`,
            [optionId, attributeId],
        );
        if (!optionResult.rows[0])
            invalid("Option does not belong to this attribute");
    }

    let valueNumber: number | null = null;
    let valueText: string | null = null;
    let valueBool: boolean | null = null;

    switch (attribute.type) {
        case "enum":
            if (optionId === null)
                invalid(
                    "optionId or optionSlug is required for enum attributes",
                );
            break;
        case "number":
            if (
                typeof rawItem.valueNumber !== "number" ||
                !Number.isFinite(rawItem.valueNumber)
            ) {
                invalid("valueNumber is required for number attributes");
            }
            valueNumber = rawItem.valueNumber;
            if (optionId !== null)
                invalid("Number attributes cannot use an option");
            break;
        case "string":
            valueText = requiredString(rawItem.valueText, "valueText", 500);
            if (optionId !== null)
                invalid("String attributes cannot use an option");
            break;
        case "boolean":
            if (typeof rawItem.valueBool !== "boolean")
                invalid("valueBool is required for boolean attributes");
            valueBool = rawItem.valueBool;
            if (optionId !== null)
                invalid("Boolean attributes cannot use an option");
            break;
        default:
            invalid("Unsupported attribute type");
    }

    return { attributeId, optionId, valueNumber, valueText, valueBool };
}

export async function replaceProductAttributes(rawId: string, raw: unknown) {
    const productId = positiveId(rawId, "productId");
    const items = parseAttributeItems(raw);
    const client = await pool.connect();
    let transactionOpen = false;

    try {
        await client.query("BEGIN");
        transactionOpen = true;
        const product = await client.query(
            `SELECT category_id FROM products WHERE id = $1 FOR UPDATE`,
            [productId],
        );
        if (!product.rows[0])
            throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");
        const categoryId = Number(product.rows[0].category_id);

        const seen = new Set<number>();
        const values: AttributeWriteInput[] = [];
        for (const rawItem of items) {
            if (!isObject(rawItem)) invalid("Invalid attribute item");
            const id = positiveId(rawItem.attributeId, "attributeId");
            if (seen.has(id)) invalid("Duplicate attributeId");
            seen.add(id);
            values.push(
                await validateAndResolveAttribute(
                    client,
                    categoryId,
                    rawItem,
                    false,
                ),
            );
        }

        await client.query(
            `DELETE FROM product_attribute_values WHERE product_id = $1`,
            [productId],
        );
        for (const value of values) {
            await client.query(
                `
                    INSERT INTO product_attribute_values
                        (product_id, attribute_id, option_id, value_num, value_text, value_bool)
                    VALUES ($1, $2, $3, $4, $5, $6)
                `,
                [
                    productId,
                    value.attributeId,
                    value.optionId,
                    value.valueNumber,
                    value.valueText,
                    value.valueBool,
                ],
            );
        }

        await client.query("COMMIT");
        transactionOpen = false;
        return { productId, itemsCount: values.length };
    } catch (error) {
        if (transactionOpen) await rollback(client);
        throw error;
    } finally {
        client.release();
    }
}

export async function replaceVariantAttributes(rawId: string, raw: unknown) {
    const variantId = positiveId(rawId, "variantId");
    const items = parseAttributeItems(raw);
    const client = await pool.connect();
    let transactionOpen = false;

    try {
        await client.query("BEGIN");
        transactionOpen = true;
        const variant = await client.query(
            `
                SELECT p.category_id
                FROM product_variants pv
                JOIN products p ON p.id = pv.product_id
                WHERE pv.id = $1
                FOR UPDATE OF pv
            `,
            [variantId],
        );
        if (!variant.rows[0])
            throw new AppError(
                404,
                "VARIANT_NOT_FOUND",
                "Product variant not found",
            );
        const categoryId = Number(variant.rows[0].category_id);

        const seen = new Set<number>();
        const values: AttributeWriteInput[] = [];
        for (const rawItem of items) {
            if (!isObject(rawItem)) invalid("Invalid attribute item");
            const id = positiveId(rawItem.attributeId, "attributeId");
            if (seen.has(id)) invalid("Duplicate attributeId");
            seen.add(id);
            values.push(
                await validateAndResolveAttribute(
                    client,
                    categoryId,
                    rawItem,
                    true,
                ),
            );
        }

        await client.query(
            `DELETE FROM variant_attribute_values WHERE variant_id = $1`,
            [variantId],
        );
        for (const value of values) {
            await client.query(
                `
                    INSERT INTO variant_attribute_values
                        (variant_id, attribute_id, option_id, value_num, value_text, value_bool)
                    VALUES ($1, $2, $3, $4, $5, $6)
                `,
                [
                    variantId,
                    value.attributeId,
                    value.optionId,
                    value.valueNumber,
                    value.valueText,
                    value.valueBool,
                ],
            );
        }

        await client.query("COMMIT");
        transactionOpen = false;
        return { variantId, itemsCount: values.length };
    } catch (error) {
        if (transactionOpen) await rollback(client);
        throw error;
    } finally {
        client.release();
    }
}
