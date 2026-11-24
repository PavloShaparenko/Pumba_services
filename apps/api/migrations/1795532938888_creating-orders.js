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
        CREATE TYPE order_status AS ENUM (
        'new',
        'confirmed',
        'ready',
        'shipped',
        'done',
        'cancelled'
        );

        CREATE TYPE payment_method AS ENUM ('cod', 'card');
        CREATE TYPE delivery_method AS ENUM ('pickup', 'courier', 'nova_poshta');

        CREATE SEQUENCE order_number_seq START 10001;

        CREATE  TABLE orders (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        number text NOT NULL UNIQUE DEFAULT ('ES-' || nextval('order_number_seq')::text),
        user_id bigint REFERENCES users(id)  ON DELETE SET NULL,
        status order_status NOT NULL DEFAULT 'new',
        customer_name text NOT NULL,
        customer_email citext NOT NULL,
        customer_phone text NOT NULL,
        delivery_method delivery_method NOT NULL,
        delivery_payload jsonb NOT NULL DEFAULT '{}' ::jsonb,
        payment_method payment_method NOT NULL DEFAULT 'cod',
        comment text,
        items_total numeric(12, 2) NOT NULL CHECK (items_total >= 0),
        delivery_total numeric(12, 2) NOT NULL DEFAULT 0 CHECK (delivery_total >=0),
        grand_total numeric(12, 2) NOT NULL CHECK (grand_total>= 0),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX orders_user_id_idx ON orders (user_id);
        CREATE INDEX orders_status_created_at_idx ON orders (status, created_at DESC);
        
        CREATE TRIGGER order_set_updated_at 
        BEFORE UPDATE ON orders
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();

        CREATE TABLE order_items (
        id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        order_id     bigint NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
        variant_id   bigint REFERENCES product_variants (id) ON DELETE SET NULL,
        product_name text NOT NULL,
        sku          text NOT NULL,
        price        numeric(12, 2) NOT NULL CHECK (price >= 0),
        qty          int NOT NULL CHECK (qty > 0)
        );

        
        CREATE INDEX order_items_order_id_idx ON order_items (order_id);
        CREATE TABLE order_status_history (
          id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          order_id    bigint NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
          from_status order_status,
          to_status   order_status NOT NULL,
          changed_by  bigint REFERENCES users (id) ON DELETE SET NULL,
          created_at  timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX order_status_history_order_id_idx ON order_status_history (order_id);

        
        `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
    pgm.sql(`
        DROP TABLE order_status_history;
        DROP TABLE order_items;
        
        DROP TABLE orders;

        DROP TYPE payment_method;
        DROP TYPE delivery_method;
        DROP TYPE order_status;
        DROP SEQUENCE order_number_seq;
        `);
};
