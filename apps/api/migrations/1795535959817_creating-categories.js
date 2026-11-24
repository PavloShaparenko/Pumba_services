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
            INSERT INTO categories (name, slug, sort_order) VALUES
            ('Telefony',             'phones',      1),
            ('Laptopy',              'laptops',     2),
            ('Komputery PC',         'pcs',         3),
            ('Słuchawki',            'headphones',  4),
            ('Myszy',                'mice',        5),
            ('Klawiatury',           'keyboards',   6),
            ('Ładowarki',            'chargers',    7);

            INSERT INTO attributes (name, slug, type, unit) VALUES
            ('Marka',                'brand',           'enum',    NULL),
            ('Kolor',                'color',           'enum',    NULL),
            ('Przekątna',            'screen_size',     'number',  'cal'),
            ('Pamięć RAM',           'ram',             'enum',    'GB'),
            ('Pamięć',               'storage',         'enum',    'GB'),
            ('Procesor',             'cpu',             'string',  NULL),
            ('Karta graficzna',      'gpu',             'string',  NULL),
            ('Typ',                  'type',            'enum',    NULL),
            ('Złącze',               'connector',       'enum',    NULL),
            ('Moc',                  'wattage',         'number',  'W'),
            ('Podświetlenie',        'backlight',       'boolean', NULL),
            ('Bezprzewodowy',        'wireless',        'boolean', NULL);

-- Marka jako atrybut-filtr dublowałaby tabelę brands.
-- Do filtrowania fasetowego wygodniej używać products.brand_id,
-- dlatego atrybut brand nie musi być przypisywany do kategorii.
-- color / ram / storage — atrybuty na poziomie wariantów.

            INSERT INTO category_attributes (category_id, attribute_id, sort_order, is_filter, is_variant)
            SELECT c.id, a.id, x.sort_order, x.is_filter, x.is_variant
            FROM (VALUES
            ('phones',     'color',       1, true,  true),
            ('phones',     'ram',         2, true,  true),
            ('phones',     'storage',     3, true,  true),
            ('phones',     'screen_size', 4, true,  false),
            ('laptops',    'cpu',         1, true,  false),
            ('laptops',    'ram',         2, true,  true),
            ('laptops',    'storage',     3, true,  true),
            ('laptops',    'gpu',         4, true,  false),
            ('laptops',    'screen_size', 5, true,  false),
            ('pcs',        'cpu',         1, true,  false),
            ('pcs',        'ram',         2, true,  true),
            ('pcs',        'storage',     3, true,  true),
            ('pcs',        'gpu',         4, true,  false),
            ('headphones', 'type',        1, true,  false),
            ('headphones', 'connector',   2, true,  false),
            ('headphones', 'wireless',    3, true,  false),
            ('headphones', 'color',       4, true,  true),
            ('mice',       'wireless',    1, true,  false),
            ('mice',       'color',       2, true,  true),
            ('keyboards',  'type',        1, true,  false),
            ('keyboards',  'backlight',   2, true,  false),
            ('keyboards',  'wireless',    3, true,  false),
            ('chargers',   'connector',   1, true,  false),
            ('chargers',   'wattage',     2, true,  true)
            ) AS x(category_slug, attr_slug, sort_order, is_filter, is_variant)
            JOIN categories c ON c.slug = x.category_slug
            JOIN attributes a ON a.slug = x.attr_slug;

            INSERT INTO attribute_options (attribute_id, label, slug, sort_order)
            SELECT a.id, o.label, o.slug, o.sort_order
            FROM (VALUES
            ('ram',       '4 GB',        '4',        1),
            ('ram',       '8 GB',        '8',        2),
            ('ram',       '16 GB',       '16',       3),
            ('ram',       '32 GB',       '32',       4),
            ('storage',   '128 GB',      '128',      1),
            ('storage',   '256 GB',      '256',      2),
            ('storage',   '512 GB',      '512',      3),
            ('storage',   '1024 GB',     '1024',     4),
            ('color',     'Czarny',      'black',    1),
            ('color',     'Biały',       'white',    2),
            ('color',     'Niebieski',   'blue',     3),
            ('type',      'TWS',         'tws',      1),
            ('type',      'Nauszne',     'on-ear',   2),
            ('type',      'Mechaniczna', 'mech',     3),
            ('type',      'Membranowa',  'membrane', 4),
            ('connector', 'USB-C',       'usb-c',    1),
            ('connector', 'Lightning',  'lightning',2),
            ('connector', '3,5 mm',      'aux',      3)
            ) AS o(attr_slug, label, slug, sort_order)
            JOIN attributes a ON a.slug = o.attr_slug;
        
        
        `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
    pgm.sql(`
        
        DELETE FROM category_attributes ca
        USING categories c, attributes a
        WHERE ca.category_id = c.id
        AND ca.attribute_id = a.id
        AND (c.slug, a.slug) IN (
        ('phones',     'color'),
        ('phones',     'ram'),
        ('phones',     'storage'),
        ('phones',     'screen_size'),
        ('laptops',    'cpu'),
        ('laptops',    'ram'),
        ('laptops',    'storage'),
        ('laptops',    'gpu'),
        ('laptops',    'screen_size'),
        ('pcs',        'cpu'),
        ('pcs',        'ram'),
        ('pcs',        'storage'),
        ('pcs',        'gpu'),
        ('headphones', 'type'),
        ('headphones', 'connector'),
        ('headphones', 'wireless'),
        ('headphones', 'color'),
        ('mice',       'wireless'),
        ('mice',       'color'),
        ('keyboards',  'type'),
        ('keyboards',  'backlight'),
        ('keyboards',  'wireless'),
        ('chargers',   'connector'),
        ('chargers',   'wattage')
        );



        DELETE FROM attribute_options ao
        USING attributes a
        WHERE ao.attribute_id = a.id
        AND (a.slug, ao.slug) IN (
        ('ram',       '4'),
        ('ram',       '8'),
        ('ram',       '16'),
        ('ram',       '32'),
        ('storage',   '128'),
        ('storage',   '256'),
        ('storage',   '512'),
        ('storage',   '1024'),
        ('color',     'black'),
        ('color',     'white'),
        ('color',     'blue'),
        ('type',      'tws'),
        ('type',      'on-ear'),
        ('type',      'mech'),
        ('type',      'membrane'),
        ('connector', 'usb-c'),
        ('connector', 'lightning'),
        ('connector', 'aux')
        );


        DELETE FROM attributes
        WHERE slug IN (
        'brand',
        'color',
        'screen_size',
        'ram',
        'storage',
        'cpu',
        'gpu',
        'type',
        'connector',
        'wattage',
        'backlight',
        'wireless'
        );


        DELETE FROM categories
        WHERE slug IN (
        'phones',
        'laptops',
        'pcs',
        'headphones',
        'mice',
        'keyboards',
        'chargers'
        );
        

        `);
};
