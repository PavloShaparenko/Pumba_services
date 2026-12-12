/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
    pgm.sql(`
        ALTER TABLE product_attribute_values
            ALTER COLUMN option_id DROP NOT NULL;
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
                FROM product_attribute_values
                WHERE option_id IS NULL
            ) THEN
                RAISE EXCEPTION
                    'Cannot require product attribute options while non-enum values exist';
            END IF;
        END
        $$;

        ALTER TABLE product_attribute_values
            ALTER COLUMN option_id SET NOT NULL;
    `);
};
