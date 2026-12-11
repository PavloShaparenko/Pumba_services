import pool from "../services/pool";

export interface Brand {
    id: number;
    name: string;
    slug: string;
}

export interface CategoryFilter {
    id: number;
    slug: string;
    name: string;
    is_variant: boolean;
    options: {
        slug: string;
        name: string;
    }[];
}

export interface CategoryDefinition {
    slug: string;
    name: string;
    filters: CategoryFilter[];
}

export interface ProductAttribute {
    slug: string;
    name: string;
    value: string;
    optionSlug: string | null;
}

export interface ProductListFilters {
    category?: string;
    brand?: string;
    minPrice?: number;
    maxPrice?: number;
    inStock?: boolean;
    sort: "price_asc" | "price_desc" | "new";
    page: number;
    pageSize: number;
    q?: string;

    attributes: {
        id: number;
        value: string;
        isVariant: boolean;
    }[];
}

// BRANDS

export async function getBrandsDb(): Promise<Brand[]> {
    const result = await pool.query<Brand>(`
    SELECT id, name, slug
    FROM brands
    WHERE is_active = TRUE
    ORDER BY name, id
  `);

    return result.rows;
}

// CATEGORY FILTER DEFINITIONS

export async function getCategoryDefinitionDb(
    slug: string,
): Promise<CategoryDefinition | null> {
    const result = await pool.query(
        `
      SELECT
        c.slug AS category_slug,
        c.name AS category_name,

        a.id AS attribute_id,
        a.slug AS attribute_slug,
        a.name AS attribute_name,

        ca.is_variant,

        COALESCE(options.items, '[]'::json) AS options

      FROM categories c

      LEFT JOIN category_attributes ca
        ON ca.category_id = c.id
        AND ca.is_filter = TRUE

      LEFT JOIN attributes a
        ON a.id = ca.attribute_id

      LEFT JOIN LATERAL (
        SELECT json_agg(
          json_build_object(
            'slug', ao.slug,
            'name', ao.label
          )
          ORDER BY ao.sort_order, ao.id
        ) AS items
        FROM attribute_options ao
        WHERE ao.attribute_id = a.id
      ) options ON TRUE

      WHERE c.slug = $1
        AND c.is_active = TRUE

      ORDER BY ca.sort_order NULLS LAST, a.id
    `,
        [slug],
    );

    if (result.rows.length === 0) {
        return null;
    }

    return {
        slug: result.rows[0].category_slug,
        name: result.rows[0].category_name,

        filters: result.rows
            .filter((row) => row.attribute_id !== null)
            .map((row) => ({
                id: row.attribute_id,
                slug: row.attribute_slug,
                name: row.attribute_name,
                is_variant: row.is_variant,
                options: row.options,
            })),
    };
}

// PRODUCTS LIST

export async function getProductsDb(filters: ProductListFilters) {
    const values: unknown[] = [];

    function add(value: unknown): string {
        values.push(value);
        return `$${values.length}`;
    }

    const conditions: string[] = ["p.status = 'active'", "c.is_active = TRUE"];

    if (filters.category) {
        conditions.push(`c.slug = ${add(filters.category)}`);
    }

    if (filters.brand) {
        conditions.push(`b.slug = ${add(filters.brand)}`);
    }

    if (filters.minPrice !== undefined) {
        conditions.push(`lv.price >= ${add(filters.minPrice)}`);
    }

    if (filters.maxPrice !== undefined) {
        conditions.push(`lv.price <= ${add(filters.maxPrice)}`);
    }

    if (filters.inStock === true) {
        conditions.push(`
      EXISTS (
        SELECT 1
        FROM product_variants stock_variant
        WHERE stock_variant.product_id = p.id
          AND stock_variant.stock > 0
      )
    `);
    }

    if (filters.inStock === false) {
        conditions.push(`
      NOT EXISTS (
        SELECT 1
        FROM product_variants stock_variant
        WHERE stock_variant.product_id = p.id
          AND stock_variant.stock > 0
      )
    `);
    }

    if (filters.q) {
        const search = add(`%${filters.q}%`);

        conditions.push(`
      (
        p.name ILIKE ${search}
        OR EXISTS (
          SELECT 1
          FROM product_variants search_variant
          WHERE search_variant.product_id = p.id
            AND search_variant.sku ILIKE ${search}
        )
      )
    `);
    }

    // Product-level attributes.

    for (const filter of filters.attributes.filter((item) => !item.isVariant)) {
        const attributeId = add(filter.id);
        const value = add(filter.value);

        conditions.push(`
      EXISTS (
        SELECT 1
        FROM product_attribute_values pav

        LEFT JOIN attribute_options ao
          ON ao.id = pav.option_id

        WHERE pav.product_id = p.id
          AND pav.attribute_id = ${attributeId}

          AND (
            ao.slug = ${value}
            OR pav.value_text = ${value}
            OR pav.value_num::text = ${value}
            OR pav.value_bool::text = ${value}
          )
      )
    `);
    }

    // Variant-level attributes.
    // Все фильтры должны совпасть в ОДНОМ варианте товара.

    const variantFilters = filters.attributes.filter((item) => item.isVariant);

    if (variantFilters.length > 0) {
        const variantConditions = variantFilters.map((filter) => {
            const attributeId = add(filter.id);
            const value = add(filter.value);

            return `
        EXISTS (
          SELECT 1
          FROM variant_attribute_values vav

          LEFT JOIN attribute_options ao
            ON ao.id = vav.option_id

          WHERE vav.variant_id = pv.id
            AND vav.attribute_id = ${attributeId}

            AND (
              ao.slug = ${value}
              OR vav.value_text = ${value}
              OR vav.value_num::text = ${value}
              OR vav.value_bool::text = ${value}
            )
        )
      `;
        });

        conditions.push(`
      EXISTS (
        SELECT 1
        FROM product_variants pv
        WHERE pv.product_id = p.id
          AND ${variantConditions.join(" AND ")}
      )
    `);
    }

    const whereSql = conditions.join("\nAND ");

    // Для карточки выбирается default-вариант,
    // а если его нет — вариант с минимальной ценой.

    const fromSql = `
    FROM products p

    JOIN categories c
      ON c.id = p.category_id

    LEFT JOIN brands b
      ON b.id = p.brand_id

    INNER JOIN LATERAL (
      SELECT
        pv.id,
        pv.price,
        pv.old_price,
        pv.is_default

      FROM product_variants pv

      WHERE pv.product_id = p.id

      ORDER BY
        pv.is_default DESC,
        pv.price ASC,
        pv.id ASC

      LIMIT 1
    ) lv ON TRUE
  `;

    // TOTAL

    const countResult = await pool.query<{ total: number }>(
        `
      SELECT COUNT(DISTINCT p.id)::integer AS total
      ${fromSql}
      WHERE ${whereSql}
    `,
        values,
    );

    const total = countResult.rows[0].total;

    // SORT WHITELIST

    const sortSql = {
        //to avoid sql injection, we use a whitelist of allowed sort values
        price_asc: "lv.price ASC, p.id DESC",
        price_desc: "lv.price DESC, p.id DESC",
        new: "p.created_at DESC, p.id DESC",
    }[filters.sort];

    const limitPlaceholder = add(filters.pageSize);
    const offsetPlaceholder = add((filters.page - 1) * filters.pageSize);

    // ITEMS

    const result = await pool.query(
        `
      SELECT
        p.id,
        p.slug,
        p.name,

        CASE
          WHEN b.id IS NULL THEN NULL
          ELSE json_build_object(
            'id', b.id,
            'name', b.name,
            'slug', b.slug
          )
        END AS brand,

        c.slug AS category_slug,

        img.url AS image_url,

        lv.price,
        lv.old_price,

        EXISTS (
          SELECT 1
          FROM product_variants stock_variant
          WHERE stock_variant.product_id = p.id
            AND stock_variant.stock > 0
        ) AS in_stock

      ${fromSql}

      LEFT JOIN LATERAL (
        SELECT pi.url
        FROM product_images pi

        WHERE (pi.product_id = p.id AND pi.variant_id IS NULL)
          OR pi.variant_id = lv.id

        ORDER BY
          CASE
            WHEN pi.variant_id = lv.id THEN 0
            ELSE 1
          END,
          pi.sort_order,
          pi.id

        LIMIT 1
      ) img ON TRUE

      WHERE ${whereSql}

      ORDER BY ${sortSql}

      LIMIT ${limitPlaceholder}
      OFFSET ${offsetPlaceholder}
    `,
        values,
    );

    return {
        items: result.rows.map((row) => ({
            id: row.id,
            slug: row.slug,
            name: row.name,
            brand: row.brand,
            categorySlug: row.category_slug,
            imageUrl: row.image_url,
            price: Number(row.price),
            oldPrice: row.old_price === null ? null : Number(row.old_price),
            inStock: row.in_stock,
        })),

        page: filters.page,
        pageSize: filters.pageSize,
        total,
    };
}

// PRODUCT DETAIL

export async function getProductDetailDb(slug: string) {
    const productResult = await pool.query(
        `
      SELECT
        p.id,
        p.category_id,
        p.slug,
        p.name,
        p.description,

        CASE
          WHEN b.id IS NULL THEN NULL
          ELSE json_build_object(
            'id', b.id,
            'name', b.name,
            'slug', b.slug
          )
        END AS brand,

        c.slug AS category_slug

      FROM products p

      JOIN categories c
        ON c.id = p.category_id

      LEFT JOIN brands b
        ON b.id = p.brand_id

      WHERE p.slug = $1
        AND p.status = 'active'
        AND c.is_active = TRUE

      LIMIT 1
    `,
        [slug],
    );

    if (productResult.rows.length === 0) {
        return null;
    }

    const product = productResult.rows[0];

    // IMAGES

    const imagesResult = await pool.query(
        `
      SELECT
        id,
        url,
        alt,
        variant_id

      FROM product_images

      WHERE product_id = $1
         OR variant_id IN (SELECT id FROM product_variants WHERE product_id = $1)

      ORDER BY
        CASE WHEN variant_id IS NULL THEN 0 ELSE 1 END,
        sort_order,
        id
    `,
        [product.id],
    );

    const images = imagesResult.rows;

    // VARIANTS

    const variantsResult = await pool.query(
        `
      SELECT
        id,
        sku,
        price,
        old_price,
        stock,
        is_default

      FROM product_variants

      WHERE product_id = $1

      ORDER BY is_default DESC, id
    `,
        [product.id],
    );

    const variants = variantsResult.rows;

    const variantIds = variants.map((item) => item.id);

    // VARIANT ATTRIBUTES

    let variantAttributes: any[] = [];

    if (variantIds.length > 0) {
        const result = await pool.query(
            `
        SELECT
          vav.variant_id,
          a.slug,
          a.name,

          ao.slug AS option_slug,

          COALESCE(
            ao.label,
            vav.value_text,
            vav.value_num::text,
            vav.value_bool::text
          ) AS value

        FROM variant_attribute_values vav

        JOIN attributes a
          ON a.id = vav.attribute_id

        JOIN category_attributes ca
          ON ca.attribute_id = a.id
          AND ca.is_variant = TRUE
          AND ca.category_id = $2

        LEFT JOIN attribute_options ao
          ON ao.id = vav.option_id

        WHERE vav.variant_id = ANY($1::bigint[])

        ORDER BY a.name
      `,
            [variantIds, product.category_id],
        );

        variantAttributes = result.rows;
    }

    // PRODUCT ATTRIBUTES

    const productAttributesResult = await pool.query(
        `
      SELECT
        a.slug,
        a.name,

        ao.slug AS option_slug,

        COALESCE(
          ao.label,
          pav.value_text,
          pav.value_num::text,
          pav.value_bool::text
        ) AS value

      FROM product_attribute_values pav

      JOIN attributes a
        ON a.id = pav.attribute_id

      JOIN category_attributes ca
        ON ca.attribute_id = a.id
        AND ca.is_variant = FALSE
        AND ca.category_id = $2

      LEFT JOIN attribute_options ao
        ON ao.id = pav.option_id

      WHERE pav.product_id = $1

      ORDER BY a.name
    `,
        [product.id, product.category_id],
    );

    return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        description: product.description,
        brand: product.brand,
        categorySlug: product.category_slug,

        images: images.map((image) => ({
            id: image.id,
            url: image.url,
            alt: image.alt,
            variantId: image.variant_id,
        })),

        variants: variants.map((variant) => ({
            id: variant.id,
            sku: variant.sku,
            price: Number(variant.price),
            oldPrice:
                variant.old_price === null ? null : Number(variant.old_price),
            stock: variant.stock,
            isDefault: variant.is_default,

            imageUrl:
                images.find((image) => image.variant_id === variant.id)?.url ??
                null,

            attributes: variantAttributes
                .filter((attribute) => attribute.variant_id === variant.id)
                .map((attribute) => ({
                    slug: attribute.slug,
                    name: attribute.name,
                    value: attribute.value,
                    optionSlug: attribute.option_slug,
                })),
        })),

        attributes: productAttributesResult.rows.map((attribute) => ({
            slug: attribute.slug,
            name: attribute.name,
            value: attribute.value,
            optionSlug: attribute.option_slug,
        })),
    };
}
