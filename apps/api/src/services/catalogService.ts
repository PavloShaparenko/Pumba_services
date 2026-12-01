import AppError from "../errors/AppError";

import {
    getBrandsDb,
    getCategoryDefinitionDb,
    getProductsDb,
    getProductDetailDb,
} from "../db/catalog";

import type { ProductListFilters } from "../db/catalog";

const RESERVED_PARAMS = new Set([
    "category",
    "brand",
    "minPrice",
    "maxPrice",
    "inStock",
    "sort",
    "page",
    "pageSize",
    "q",
]);

function validationError(): never {
    throw new AppError(
        422,
        "VALIDATION_ERROR",
        "Invalid catalog query parameters",
    );
}

function readSingle(params: URLSearchParams, name: string): string | undefined {
    const values = params.getAll(name);

    if (values.length > 1) {
        return validationError();
    }

    return values[0] ?? undefined;
}

function readNumber(
    value: string | undefined,
    defaultValue?: number,
): number | undefined {
    if (value === undefined) {
        return defaultValue;
    }

    if (value.trim() === "") {
        return validationError();
    }

    const number = Number(value);

    if (!Number.isFinite(number) || number < 0) {
        return validationError();
    }

    return number;
}

function readInteger(
    value: string | undefined,
    defaultValue: number,
    max: number,
): number {
    const number = readNumber(value, defaultValue);

    if (
        number === undefined ||
        !Number.isInteger(number) ||
        number < 1 ||
        number > max
    ) {
        return validationError();
    }

    return number;
}

async function parseFilters(
    params: URLSearchParams,
    searchMode = false,
): Promise<ProductListFilters> {
    const category = readSingle(params, "category");
    const brand = readSingle(params, "brand");

    const minPrice = readNumber(readSingle(params, "minPrice"));

    const maxPrice = readNumber(readSingle(params, "maxPrice"));

    const inStockValue = readSingle(params, "inStock");

    let inStock: boolean | undefined;

    if (inStockValue !== undefined) {
        if (inStockValue !== "0" && inStockValue !== "1") {
            return validationError();
        }

        inStock = inStockValue === "1";
    }

    const sortValue = readSingle(params, "sort") ?? "new";

    if (
        sortValue !== "price_asc" &&
        sortValue !== "price_desc" &&
        sortValue !== "new"
    ) {
        return validationError();
    }

    const page = readInteger(readSingle(params, "page"), 1, 1000000);

    const pageSize = readInteger(readSingle(params, "pageSize"), 20, 100);

    const q = readSingle(params, "q")?.trim();

    if (searchMode && (!q || q.length > 100)) {
        return validationError();
    }

    if (q && q.length > 100) {
        return validationError();
    }

    if (
        minPrice !== undefined &&
        maxPrice !== undefined &&
        minPrice > maxPrice
    ) {
        return validationError();
    }

    // Загружаем разрешённые фильтры категории.

    let categoryDefinition = null;

    if (category) {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category)) {
            return validationError();
        }

        categoryDefinition = await getCategoryDefinitionDb(category);

        if (!categoryDefinition) {
            throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found");
        }
    }

    if (brand && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(brand)) {
        return validationError();
    }

    const attributes: ProductListFilters["attributes"] = [];

    // Все неизвестные ключи query трактуем как фильтры атрибутов.

    for (const key of params.keys()) {
        if (RESERVED_PARAMS.has(key)) {
            continue;
        }

        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) {
            return validationError();
        }

        const value = readSingle(params, key);

        if (!value || value.length > 100 || !categoryDefinition) {
            return validationError();
        }

        const attribute = categoryDefinition.filters.find(
            (item) => item.slug === key,
        );

        if (!attribute) {
            return validationError();
        }

        attributes.push({
            id: attribute.id,
            value,
            isVariant: attribute.is_variant,
        });
    }

    return {
        category,
        brand,
        minPrice,
        maxPrice,
        inStock,
        sort: sortValue,
        page,
        pageSize,
        q: searchMode ? q : undefined,
        attributes,
    };
}

// BRANDS

export async function listBrands() {
    const items = await getBrandsDb();

    return { items };
}

// CATEGORY ATTRIBUTES

export async function getCategoryAttributes(slug: string) {
    const category = await getCategoryDefinitionDb(slug);

    if (!category) {
        throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found");
    }

    return {
        category: {
            slug: category.slug,
            name: category.name,
        },

        items: category.filters.map((filter) => ({
            slug: filter.slug,
            name: filter.name,
            isVariant: filter.is_variant,
            options: filter.options,
        })),
    };
}

// PRODUCTS

export async function listProducts(params: URLSearchParams) {
    const filters = await parseFilters(params);

    return getProductsDb(filters);
}

// SEARCH

export async function searchProducts(params: URLSearchParams) {
    const filters = await parseFilters(params, true);

    return getProductsDb(filters);
}

// PRODUCT DETAIL

export async function getProduct(slug: string) {
    const product = await getProductDetailDb(slug);

    if (!product) {
        throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");
    }

    return { item: product };
}
