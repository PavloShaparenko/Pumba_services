import type { RouteHandler } from "../types";

import {
    listBrands,
    getCategoryAttributes,
    listProducts,
    searchProducts,
    getProduct,
} from "../../services/catalogService";

export const brandsHandler: RouteHandler = async () => {
    const result = await listBrands();

    return {
        statusCode: 200,
        body: result,
    };
};

export const categoryAttributesHandler: RouteHandler = async (context) => {
    const result = await getCategoryAttributes(context.params.slug);

    return {
        statusCode: 200,
        body: result,
    };
};

export const productsHandler: RouteHandler = async (context) => {
    const result = await listProducts(context.url.searchParams);

    return {
        statusCode: 200,
        body: result,
    };
};

export const searchHandler: RouteHandler = async (context) => {
    const result = await searchProducts(context.url.searchParams);

    return {
        statusCode: 200,
        body: result,
    };
};

export const productDetailHandler: RouteHandler = async (context) => {
    const result = await getProduct(context.params.slug);

    return {
        statusCode: 200,
        body: result,
    };
};
