BEGIN;

-- =========================================
-- 1. BRANDS
-- =========================================

INSERT INTO brands (name, slug)
VALUES
    ('Apple', 'apple'),
    ('Samsung', 'samsung'),
    ('Lenovo', 'lenovo'),
    ('MSI', 'msi'),
    ('Sony', 'sony'),
    ('Logitech', 'logitech'),
    ('Anker', 'anker')
ON CONFLICT (slug) DO NOTHING;


-- =========================================
-- 2. CATEGORY SLUG MAPPING
-- =========================================

CREATE TEMP TABLE seed_category_mapping (
    category_key TEXT PRIMARY KEY,
    category_slug TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO seed_category_mapping (category_key, category_slug)
SELECT DISTINCT ON (m.category_key)
    m.category_key,
    c.slug
FROM (
    VALUES
        ('phones', ARRAY['phones', 'telefony']::TEXT[]),
        ('laptops', ARRAY['laptops', 'laptopy']::TEXT[]),
        ('pcs', ARRAY['pcs', 'computers', 'komputery-pc']::TEXT[]),
        ('headphones', ARRAY['headphones', 'sluchawki']::TEXT[]),
        ('mice', ARRAY['mice', 'myszy']::TEXT[]),
        ('keyboards', ARRAY['keyboards', 'klawiatury']::TEXT[]),
        ('chargers', ARRAY['chargers', 'ladowarki']::TEXT[])
) AS m(category_key, candidates)
JOIN categories c
    ON c.slug = ANY(m.candidates)
WHERE c.is_active = TRUE
ORDER BY
    m.category_key,
    array_position(m.candidates, c.slug);


-- =========================================
-- 3. PRODUCTS
-- =========================================

WITH seed_products (
    slug,
    name,
    category_key,
    brand_slug,
    description
) AS (
    VALUES
        (
            'iphone-15',
            'iPhone 15',
            'phones',
            'apple',
            'Apple iPhone 15 smartphone'
        ),
        (
            'samsung-galaxy-s24',
            'Samsung Galaxy S24',
            'phones',
            'samsung',
            'Samsung Galaxy S24 smartphone'
        ),
        (
            'macbook-air-m3',
            'MacBook Air M3',
            'laptops',
            'apple',
            'Apple MacBook Air with M3 processor'
        ),
        (
            'lenovo-ideapad-slim-5',
            'Lenovo IdeaPad Slim 5',
            'laptops',
            'lenovo',
            'Lenovo IdeaPad Slim laptop'
        ),
        (
            'msi-pro-desktop',
            'MSI PRO Desktop',
            'pcs',
            'msi',
            'Desktop PC'
        ),
        (
            'sony-wh-1000xm5',
            'Sony WH-1000XM5',
            'headphones',
            'sony',
            'Wireless headphones'
        ),
        (
            'logitech-mx-master-3s',
            'Logitech MX Master 3S',
            'mice',
            'logitech',
            'Wireless mouse'
        ),
        (
            'logitech-mx-keys',
            'Logitech MX Keys',
            'keyboards',
            'logitech',
            'Wireless keyboard'
        ),
        (
            'anker-737-charger',
            'Anker 737 Charger',
            'chargers',
            'anker',
            'USB-C charger'
        )
)
INSERT INTO products (
    category_id,
    brand_id,
    slug,
    name,
    description,
    status
)
SELECT
    c.id,
    b.id,
    sp.slug,
    sp.name,
    sp.description,
    'active'
FROM seed_products sp
JOIN seed_category_mapping scm
    ON scm.category_key = sp.category_key
JOIN categories c
    ON c.slug = scm.category_slug
JOIN brands b
    ON b.slug = sp.brand_slug
ON CONFLICT (slug) DO NOTHING;


-- =========================================
-- 4. PRODUCT VARIANTS
-- =========================================

INSERT INTO product_variants (
    product_id,
    sku,
    price,
    old_price,
    stock,
    is_default
)
SELECT
    p.id,
    v.sku,
    v.price,
    v.old_price,
    v.stock,
    v.is_default
FROM (
    VALUES
        ('iphone-15', 'APL-IP15-128', 3599.00, 3899.00, 10, TRUE),
        ('iphone-15', 'APL-IP15-256', 3999.00, 4299.00, 7, FALSE),

        ('samsung-galaxy-s24', 'SAM-S24-128', 3299.00, 3599.00, 8, TRUE),
        ('samsung-galaxy-s24', 'SAM-S24-256', 3599.00, 3899.00, 5, FALSE),

        ('macbook-air-m3', 'APL-MBA-M3-8-256', 4999.00, 5299.00, 5, TRUE),
        ('macbook-air-m3', 'APL-MBA-M3-16-512', 5999.00, 6299.00, 3, FALSE),

        ('lenovo-ideapad-slim-5', 'LEN-IP5-16-512', 3199.00, 3499.00, 7, TRUE),
        ('lenovo-ideapad-slim-5', 'LEN-IP5-16-1024', 3599.00, 3899.00, 4, FALSE),

        ('msi-pro-desktop', 'MSI-PRO-RYZEN', 3999.00, 4299.00, 3, TRUE),

        ('sony-wh-1000xm5', 'SONY-WH1000XM5', 1299.00, 1499.00, 8, TRUE),

        ('logitech-mx-master-3s', 'LOG-MX-MASTER-3S', 449.00, 499.00, 15, TRUE),

        ('logitech-mx-keys', 'LOG-MX-KEYS', 399.00, 449.00, 12, TRUE),

        ('anker-737-charger', 'ANK-737-CHARGER', 499.00, 549.00, 10, TRUE)
) AS v(product_slug, sku, price, old_price, stock, is_default)
JOIN products p
    ON p.slug = v.product_slug
ON CONFLICT (sku) DO NOTHING;


-- =========================================
-- 5. PRODUCT IMAGES
-- =========================================

INSERT INTO product_images (
    product_id,
    variant_id,
    url,
    alt,
    sort_order
)
SELECT
    p.id,
    NULL,
    images.url,
    images.alt,
    0
FROM (
    VALUES
        ('iphone-15', 'https://placehold.co/800x800/png?text=iPhone+15', 'iPhone 15'),
        ('samsung-galaxy-s24', 'https://placehold.co/800x800/png?text=Galaxy+S24', 'Samsung Galaxy S24'),
        ('macbook-air-m3', 'https://placehold.co/800x800/png?text=MacBook+Air+M3', 'MacBook Air M3'),
        ('lenovo-ideapad-slim-5', 'https://placehold.co/800x800/png?text=Lenovo+IdeaPad', 'Lenovo IdeaPad'),
        ('msi-pro-desktop', 'https://placehold.co/800x800/png?text=MSI+Desktop', 'MSI Desktop'),
        ('sony-wh-1000xm5', 'https://placehold.co/800x800/png?text=Sony+Headphones', 'Sony Headphones'),
        ('logitech-mx-master-3s', 'https://placehold.co/800x800/png?text=Logitech+Mouse', 'Logitech Mouse'),
        ('logitech-mx-keys', 'https://placehold.co/800x800/png?text=Logitech+Keyboard', 'Logitech Keyboard'),
        ('anker-737-charger', 'https://placehold.co/800x800/png?text=Anker+Charger', 'Anker Charger')
) AS images(product_slug, url, alt)
JOIN products p
    ON p.slug = images.product_slug
WHERE NOT EXISTS (
    SELECT 1
    FROM product_images pi
    WHERE pi.product_id = p.id
      AND pi.variant_id IS NULL
);


-- =========================================
-- 6. ENUM VARIANT ATTRIBUTES
-- =========================================

WITH seed_attributes (sku, attribute_slug, option_slug) AS (
    VALUES
        ('APL-IP15-128', 'storage', '128'),
        ('APL-IP15-256', 'storage', '256'),

        ('SAM-S24-128', 'storage', '128'),
        ('SAM-S24-256', 'storage', '256'),

        ('APL-MBA-M3-8-256', 'ram', '8'),
        ('APL-MBA-M3-8-256', 'storage', '256'),

        ('APL-MBA-M3-16-512', 'ram', '16'),
        ('APL-MBA-M3-16-512', 'storage', '512'),

        ('LEN-IP5-16-512', 'ram', '16'),
        ('LEN-IP5-16-512', 'storage', '512'),

        ('LEN-IP5-16-1024', 'ram', '16'),
        ('LEN-IP5-16-1024', 'storage', '1024')
)
INSERT INTO variant_attribute_values (
    variant_id,
    attribute_id,
    option_id
)
SELECT
    pv.id,
    a.id,
    ao.id
FROM seed_attributes sa
JOIN product_variants pv
    ON pv.sku = sa.sku
JOIN products p
    ON p.id = pv.product_id
JOIN attributes a
    ON a.slug = sa.attribute_slug
JOIN category_attributes ca
    ON ca.category_id = p.category_id
    AND ca.attribute_id = a.id
    AND ca.is_variant = TRUE
JOIN attribute_options ao
    ON ao.attribute_id = a.id
    AND ao.slug = sa.option_slug
ON CONFLICT (variant_id, attribute_id) DO UPDATE SET
    option_id = EXCLUDED.option_id,
    value_num = NULL,
    value_text = NULL,
    value_bool = NULL;


-- =========================================
-- 7. COLOR OPTIONS AND ATTRIBUTES
-- =========================================

INSERT INTO attribute_options (attribute_id, label, slug, sort_order)
SELECT a.id, 'Srebrny', 'silver', 4
FROM attributes a
WHERE a.slug = 'color'
ON CONFLICT (attribute_id, slug) DO NOTHING;

WITH seed_colors (sku, option_slug) AS (
    VALUES
        ('APL-IP15-128', 'black'),
        ('APL-IP15-256', 'black'),
        ('SAM-S24-128', 'black'),
        ('SAM-S24-256', 'black'),
        ('APL-MBA-M3-8-256', 'silver'),
        ('APL-MBA-M3-16-512', 'silver'),
        ('LEN-IP5-16-512', 'black'),
        ('LEN-IP5-16-1024', 'black')
)
INSERT INTO variant_attribute_values (
    variant_id,
    attribute_id,
    option_id
)
SELECT
    pv.id,
    a.id,
    ao.id
FROM seed_colors sc
JOIN product_variants pv
    ON pv.sku = sc.sku
JOIN products p
    ON p.id = pv.product_id
JOIN attributes a
    ON a.slug = 'color'
JOIN category_attributes ca
    ON ca.category_id = p.category_id
    AND ca.attribute_id = a.id
    AND ca.is_variant = TRUE
JOIN attribute_options ao
    ON ao.attribute_id = a.id
    AND ao.slug = sc.option_slug
ON CONFLICT (variant_id, attribute_id) DO UPDATE SET
    option_id = EXCLUDED.option_id,
    value_num = NULL,
    value_text = NULL,
    value_bool = NULL;


COMMIT;


-- =========================================
-- 8. SEED RESULT
-- =========================================

SELECT
    c.name AS category,
    p.name AS product,
    COUNT(pv.id) AS variants
FROM products p
JOIN categories c
    ON c.id = p.category_id
LEFT JOIN product_variants pv
    ON pv.product_id = p.id
WHERE p.slug IN (
    'iphone-15',
    'samsung-galaxy-s24',
    'macbook-air-m3',
    'lenovo-ideapad-slim-5',
    'msi-pro-desktop',
    'sony-wh-1000xm5',
    'logitech-mx-master-3s',
    'logitech-mx-keys',
    'anker-737-charger'
)
GROUP BY c.name, p.name
ORDER BY c.name, p.name;