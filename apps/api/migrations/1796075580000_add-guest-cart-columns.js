/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
    pgm.sql(`
        ALTER TABLE carts
            DROP CONSTRAINT carts_check,
            ADD COLUMN guest_token_hash text,
            ADD COLUMN expires_at timestamptz;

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

        CREATE UNIQUE INDEX carts_guest_token_hash_unique_idx
            ON carts (guest_token_hash)
            WHERE guest_token_hash IS NOT NULL;

        ALTER TABLE cart_items
            ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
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
                    'Cannot roll back guest cart migration while guest-token carts exist';
            END IF;
        END
        $$;

        ALTER TABLE carts
            DROP CONSTRAINT carts_identity_check;

        DROP INDEX carts_guest_token_hash_unique_idx;

        ALTER TABLE carts
            DROP COLUMN guest_token_hash,
            DROP COLUMN expires_at,
            ADD CONSTRAINT carts_check CHECK (
                (user_id IS NOT NULL AND session_id IS NULL)
                OR
                (user_id IS NULL AND session_id IS NOT NULL)
            );

        ALTER TABLE cart_items
            DROP COLUMN created_at,
            DROP COLUMN updated_at;
    `);
};
