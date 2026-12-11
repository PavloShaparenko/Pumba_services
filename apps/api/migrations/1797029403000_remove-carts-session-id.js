import { createHash } from "node:crypto";

/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = async (pgm) => {
    const { rows } = await pgm.db.query(
        "SELECT id, session_id FROM carts WHERE session_id IS NOT NULL",
    );

    pgm.sql(`
        ALTER TABLE carts
            DROP CONSTRAINT carts_identity_check;
    `);

    for (let offset = 0; offset < rows.length; offset += 500) {
        const batch = rows.slice(offset, offset + 500);
        const params = {};
        const values = batch.map((cart, index) => {
            params[`cartId${index}`] = cart.id;
            params[`tokenHash${index}`] = createHash("sha256")
                .update(cart.session_id)
                .digest("hex");

            return `({cartId${index}}::bigint, {tokenHash${index}}::text)`;
        });

        pgm.sql(
            `
                UPDATE carts AS c
                SET
                    guest_token_hash = legacy.token_hash,
                    expires_at = NOW() + INTERVAL '30 days'
                FROM (VALUES ${values.join(", ")}) AS legacy(id, token_hash)
                WHERE c.id = legacy.id;
            `,
            params,
        );
    }

    pgm.sql(`
        ALTER TABLE carts
            DROP COLUMN session_id;

        ALTER TABLE carts
            ADD CONSTRAINT carts_identity_check CHECK (
                (
                    user_id IS NOT NULL
                    AND guest_token_hash IS NULL
                    AND expires_at IS NULL
                )
                OR (
                    user_id IS NULL
                    AND guest_token_hash IS NOT NULL
                    AND expires_at IS NOT NULL
                )
            );
    `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
    pgm.sql(`
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1
                FROM carts
                WHERE guest_token_hash IS NOT NULL
            ) THEN
                RAISE EXCEPTION
                    'Cannot restore session_id while guest-token carts exist';
            END IF;
        END
        $$;

        ALTER TABLE carts
            DROP CONSTRAINT carts_identity_check;

        ALTER TABLE carts
            ADD COLUMN session_id uuid UNIQUE;

        ALTER TABLE carts
            ADD CONSTRAINT carts_identity_check CHECK (
                (
                    user_id IS NOT NULL
                    AND session_id IS NULL
                    AND guest_token_hash IS NULL
                    AND expires_at IS NULL
                )
                OR (
                    user_id IS NULL
                    AND session_id IS NOT NULL
                    AND guest_token_hash IS NULL
                    AND expires_at IS NULL
                )
                OR (
                    user_id IS NULL
                    AND session_id IS NULL
                    AND guest_token_hash IS NOT NULL
                    AND expires_at IS NOT NULL
                )
            );
    `);
};
