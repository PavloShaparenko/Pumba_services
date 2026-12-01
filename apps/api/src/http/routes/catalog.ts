import type { RouteDefinition } from "../types";

import {
    brandsHandler,
    categoryAttributesHandler,
    productsHandler,
    searchHandler,
    productDetailHandler,
} from "../handlers/catalog";

export const catalogRoutes: Array<[string, RouteDefinition]> = [
    [
        "GET /api/v1/brands",
        {
            handler: brandsHandler,
        },
    ],

    [
        "GET /api/v1/categories/:slug/attributes",
        {
            handler: categoryAttributesHandler,
        },
    ],

    [
        "GET /api/v1/products",
        {
            handler: productsHandler,
        },
    ],

    [
        "GET /api/v1/products/:slug",
        {
            handler: productDetailHandler,
        },
    ],

    [
        "GET /api/v1/search",
        {
            handler: searchHandler,
        },
    ],
];
