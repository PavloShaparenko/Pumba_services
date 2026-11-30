/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
    pgm.sql(`
        ALTER TABLE users ADD COLUMN name VARCHAR(100);

        UPDATE users
        SET name = LEFT(SPLIT_PART(email::TEXT, '@', 1), 100)
        WHERE name IS NULL;

        ALTER TABLE users ALTER COLUMN name SET NOT NULL;
        ALTER TABLE users ALTER COLUMN phone TYPE VARCHAR(32);

        ALTER TABLE users ALTER COLUMN role DROP DEFAULT;
        ALTER TABLE users ALTER COLUMN role TYPE VARCHAR(20) USING role::TEXT;

        UPDATE users SET role = 'admin' WHERE role = 'manager';

        ALTER TABLE users
            ADD CONSTRAINT users_role_check
            CHECK (role IN ('customer', 'admin'));

        ALTER TABLE users ALTER COLUMN role SET DEFAULT 'customer';

        DROP TYPE user_role;
    `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
    pgm.sql(`
        CREATE TYPE user_role AS ENUM ('customer', 'manager', 'admin');

        ALTER TABLE users
            DROP CONSTRAINT users_role_check;

        ALTER TABLE users
            ALTER COLUMN role DROP DEFAULT;

        ALTER TABLE users
            ALTER COLUMN role TYPE user_role
            USING role::user_role;

        ALTER TABLE users
            ALTER COLUMN role SET DEFAULT 'customer';

        ALTER TABLE users
            ALTER COLUMN phone TYPE TEXT;

        ALTER TABLE users
            DROP COLUMN name;
    `);
};
