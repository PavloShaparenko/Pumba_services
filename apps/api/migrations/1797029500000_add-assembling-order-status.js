/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
    pgm.sql(`
        ALTER TYPE order_status
            ADD VALUE IF NOT EXISTS 'assembling' AFTER 'confirmed';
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
                FROM orders
                WHERE status = 'assembling'
            ) OR EXISTS (
                SELECT 1
                FROM order_status_history
                WHERE from_status = 'assembling'
                   OR to_status = 'assembling'
            ) THEN
                RAISE EXCEPTION
                    'Cannot remove assembling status while orders or status history use it';
            END IF;
        END
        $$;

        ALTER TABLE orders
            ALTER COLUMN status DROP DEFAULT;

        CREATE TYPE order_status_new AS ENUM (
            'new',
            'confirmed',
            'ready',
            'shipped',
            'done',
            'cancelled'
        );

        ALTER TABLE orders
            ALTER COLUMN status TYPE order_status_new
            USING status::text::order_status_new;

        ALTER TABLE order_status_history
            ALTER COLUMN from_status TYPE order_status_new
            USING from_status::text::order_status_new,
            ALTER COLUMN to_status TYPE order_status_new
            USING to_status::text::order_status_new;

        DROP TYPE order_status;

        ALTER TYPE order_status_new RENAME TO order_status;

        ALTER TABLE orders
            ALTER COLUMN status SET DEFAULT 'new';
    `);
};
