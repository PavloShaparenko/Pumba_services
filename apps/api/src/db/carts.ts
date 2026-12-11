import type { QueryExecutor } from "./users";

export interface CartItemRow {
    id: string | number;
    variant_id: string | number;
    product_name: string;
    slug: string;
    sku: string;
    price: string | number;
    qty: number;
    stock: number;
    image_url: string | null;
}

export async function deleteExpiredGuestCartDb(
    db: QueryExecutor,
    tokenHash: string,
): Promise<void> {
    await db.query(
        `
      DELETE FROM carts
      WHERE guest_token_hash = $1
        AND expires_at <= NOW()
    `,
        [tokenHash],
    );
}

export async function findGuestCartDb(
    db: QueryExecutor,
    tokenHash: string,
): Promise<{ id: number } | null> {
    const result = await db.query<{ id: number }>(
        `
      SELECT id
      FROM carts
      WHERE guest_token_hash = $1
        AND expires_at > NOW()
      LIMIT 1
    `,
        [tokenHash],
    );

    return result.rows[0] ?? null;
}

export async function findGuestCartForUpdateDb(
    db: QueryExecutor,
    tokenHash: string,
): Promise<{ id: number } | null> {
    const result = await db.query<{ id: number }>(
        `
      SELECT id
      FROM carts
      WHERE guest_token_hash = $1
        AND expires_at > NOW()
      FOR UPDATE
    `,
        [tokenHash],
    );

    return result.rows[0] ?? null;
}

export async function createGuestCartDb(
    db: QueryExecutor,
    tokenHash: string,
    expiresAt: Date,
): Promise<number> {
    const result = await db.query<{ id: number }>(
        `
      INSERT INTO carts (
        guest_token_hash,
        expires_at
      )
      VALUES ($1, $2)

      ON CONFLICT (guest_token_hash)
      WHERE guest_token_hash IS NOT NULL

      DO UPDATE SET
        expires_at = EXCLUDED.expires_at,
        updated_at = NOW()

      RETURNING id
    `,
        [tokenHash, expiresAt],
    );

    return result.rows[0].id;
}

export async function getOrCreateUserCartDb(
    db: QueryExecutor,
    userId: number,
): Promise<number> {
    const result = await db.query<{ id: number }>(
        `
      INSERT INTO carts (user_id)
      VALUES ($1)

      ON CONFLICT (user_id)
      WHERE user_id IS NOT NULL

      DO UPDATE SET updated_at = NOW()

      RETURNING id
    `,
        [userId],
    );

    return result.rows[0].id;
}

export async function getCartItemsDb(
    db: QueryExecutor,
    cartId: number,
): Promise<CartItemRow[]> {
    const result = await db.query<CartItemRow>(
        `
      SELECT
        ci.id,
        pv.id AS variant_id,

        p.name AS product_name,
        p.slug,

        pv.sku,
        pv.price,

        ci.qty,
        pv.stock,

        img.url AS image_url

      FROM cart_items ci

      JOIN product_variants pv
        ON pv.id = ci.variant_id

      JOIN products p
        ON p.id = pv.product_id

      LEFT JOIN LATERAL (
        SELECT pi.url
        FROM product_images pi

        WHERE pi.product_id = p.id
          AND (
            pi.variant_id = pv.id
            OR pi.variant_id IS NULL
          )

        ORDER BY
          CASE
            WHEN pi.variant_id = pv.id THEN 0
            ELSE 1
          END,
          pi.sort_order,
          pi.id

        LIMIT 1
      ) img ON TRUE

      WHERE ci.cart_id = $1

      ORDER BY ci.created_at, ci.id
    `,
        [cartId],
    );

    return result.rows;
}

export async function findVariantForUpdateDb(
    db: QueryExecutor,
    variantId: number,
): Promise<{
    id: number;
    stock: number;
    status: string;
} | null> {
    const result = await db.query<{
        id: number;
        stock: number;
        status: string;
    }>(
        `
      SELECT
        pv.id,
        pv.stock,
        p.status

      FROM product_variants pv

      JOIN products p
        ON p.id = pv.product_id

      WHERE pv.id = $1

      FOR UPDATE OF pv
    `,
        [variantId],
    );

    return result.rows[0] ?? null;
}

export async function findCartItemByVariantForUpdateDb(
    db: QueryExecutor,
    cartId: number,
    variantId: number,
): Promise<{ id: number; qty: number } | null> {
    const result = await db.query<{
        id: number;
        qty: number;
    }>(
        `
      SELECT id, qty
      FROM cart_items
      WHERE cart_id = $1
        AND variant_id = $2
      FOR UPDATE
    `,
        [cartId, variantId],
    );

    return result.rows[0] ?? null;
}

export async function findCartItemForUpdateDb(
    db: QueryExecutor,
    cartId: number,
    itemId: number,
): Promise<{
    id: number;
    qty: number;
    stock: number;
    status: string;
} | null> {
    const result = await db.query<{
        id: number;
        qty: number;
        stock: number;
        status: string;
    }>(
        `
      SELECT
        ci.id,
        ci.qty,
        pv.stock,
        p.status

      FROM cart_items ci

      JOIN product_variants pv
        ON pv.id = ci.variant_id

      JOIN products p
        ON p.id = pv.product_id

      WHERE ci.cart_id = $1
        AND ci.id = $2

      FOR UPDATE OF ci, pv
    `,
        [cartId, itemId],
    );

    return result.rows[0] ?? null;
}

export async function upsertCartItemDb(
    db: QueryExecutor,
    cartId: number,
    variantId: number,
    qty: number,
): Promise<void> {
    await db.query(
        `
      INSERT INTO cart_items (
        cart_id,
        variant_id,
        qty
      )
      VALUES ($1, $2, $3)

      ON CONFLICT (cart_id, variant_id)

      DO UPDATE SET
        qty = EXCLUDED.qty,
        updated_at = NOW()
    `,
        [cartId, variantId, qty],
    );
}

export async function updateCartItemQtyDb(
    db: QueryExecutor,
    cartId: number,
    itemId: number,
    qty: number,
): Promise<void> {
    await db.query(
        `
      UPDATE cart_items
      SET
        qty = $3,
        updated_at = NOW()
      WHERE cart_id = $1
        AND id = $2
    `,
        [cartId, itemId, qty],
    );
}

export async function deleteCartItemDb(
    db: QueryExecutor,
    cartId: number,
    itemId: number,
): Promise<boolean> {
    const result = await db.query(
        `
      DELETE FROM cart_items
      WHERE cart_id = $1
        AND id = $2
      RETURNING id
    `,
        [cartId, itemId],
    );

    return result.rows.length > 0;
}

export async function mergeCartItemsDb(
    db: QueryExecutor,
    userCartId: number,
    guestCartId: number,
): Promise<void> {
    await db.query(
        `
      INSERT INTO cart_items (
        cart_id,
        variant_id,
        qty
      )

      SELECT
        $1,
        pv.id,
        LEAST(gi.qty, pv.stock)

      FROM cart_items gi

      JOIN product_variants pv
        ON pv.id = gi.variant_id

      JOIN products p
        ON p.id = pv.product_id

      WHERE gi.cart_id = $2
        AND pv.stock > 0
        AND p.status = 'active'

      ON CONFLICT (cart_id, variant_id)

      DO UPDATE SET
        qty = LEAST(
          (
            SELECT stock
            FROM product_variants
            WHERE id = EXCLUDED.variant_id
          ),
          cart_items.qty + EXCLUDED.qty
        ),
        updated_at = NOW()
    `,
        [userCartId, guestCartId],
    );
}

export async function deleteCartDb(
    db: QueryExecutor,
    cartId: number,
): Promise<void> {
    await db.query(
        `
      DELETE FROM carts
      WHERE id = $1
    `,
        [cartId],
    );
}
