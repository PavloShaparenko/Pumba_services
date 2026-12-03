import type { RouteDefinition } from "../types";
import AppError from "../../errors/AppError";
import {
    addProductImage,
    createProduct,
    createProductVariant,
    updateProduct,
    updateProductVariant,
    replaceProductAttributes,
    replaceVariantAttributes,
} from "../../services/adminService";
import { changeOrderStatus, getAdminOrders } from "../../services/orderService";

function assertAdmin(
    context: Parameters<RouteDefinition["handler"]>[0],
): number {
    if (!context.user || context.user.role !== "admin") {
        throw new AppError(403, "FORBIDDEN", "Administrator access required");
    }
    return context.user.id;
}

const createProductHandler: RouteDefinition["handler"] = async (context) => {
    assertAdmin(context);
    return {
        statusCode: 201,
        body: { item: await createProduct(context.body) },
    };
};

const updateProductHandler: RouteDefinition["handler"] = async (context) => {
    assertAdmin(context);
    return {
        statusCode: 200,
        body: { item: await updateProduct(context.params.id, context.body) },
    };
};

const createVariantHandler: RouteDefinition["handler"] = async (context) => {
    assertAdmin(context);
    return {
        statusCode: 201,
        body: {
            item: await createProductVariant(context.params.id, context.body),
        },
    };
};

const updateVariantHandler: RouteDefinition["handler"] = async (context) => {
    assertAdmin(context);
    return {
        statusCode: 200,
        body: {
            item: await updateProductVariant(context.params.id, context.body),
        },
    };
};

const addImageHandler: RouteDefinition["handler"] = async (context) => {
    assertAdmin(context);
    return {
        statusCode: 201,
        body: { item: await addProductImage(context.params.id, context.body) },
    };
};

const replaceProductAttributesHandler: RouteDefinition["handler"] = async (
    context,
) => {
    assertAdmin(context);
    return {
        statusCode: 200,
        body: {
            item: await replaceProductAttributes(
                context.params.id,
                context.body,
            ),
        },
    };
};

const replaceVariantAttributesHandler: RouteDefinition["handler"] = async (
    context,
) => {
    assertAdmin(context);
    return {
        statusCode: 200,
        body: {
            item: await replaceVariantAttributes(
                context.params.id,
                context.body,
            ),
        },
    };
};

const listAdminOrdersHandler: RouteDefinition["handler"] = async (context) => {
    assertAdmin(context);
    const status = context.url.searchParams.get("status") ?? undefined;
    return { statusCode: 200, body: { items: await getAdminOrders(status) } };
};

const changeOrderStatusHandler: RouteDefinition["handler"] = async (
    context,
) => {
    const adminId = assertAdmin(context);
    const body = context.body;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new AppError(422, "VALIDATION_ERROR", "Invalid request body");
    }
    return {
        statusCode: 200,
        body: {
            item: await changeOrderStatus(
                context.params.id,
                (body as Record<string, unknown>).toStatus,
                adminId,
            ),
        },
    };
};

export const adminRoutes: Array<[string, RouteDefinition]> = [
    [
        "POST /api/v1/admin/products",
        { authRequired: true, parseJson: true, handler: createProductHandler },
    ],
    [
        "PATCH /api/v1/admin/products/:id",
        { authRequired: true, parseJson: true, handler: updateProductHandler },
    ],
    [
        "POST /api/v1/admin/products/:id/variants",
        { authRequired: true, parseJson: true, handler: createVariantHandler },
    ],
    [
        "PATCH /api/v1/admin/variants/:id",
        { authRequired: true, parseJson: true, handler: updateVariantHandler },
    ],
    [
        "POST /api/v1/admin/products/:id/images",
        { authRequired: true, parseJson: true, handler: addImageHandler },
    ],
    [
        "PUT /api/v1/admin/products/:id/attributes",
        {
            authRequired: true,
            parseJson: true,
            handler: replaceProductAttributesHandler,
        },
    ],
    [
        "PUT /api/v1/admin/variants/:id/attributes",
        {
            authRequired: true,
            parseJson: true,
            handler: replaceVariantAttributesHandler,
        },
    ],
    [
        "GET /api/v1/admin/orders",
        { authRequired: true, handler: listAdminOrdersHandler },
    ],
    [
        "PATCH /api/v1/admin/orders/:id/status",
        {
            authRequired: true,
            parseJson: true,
            handler: changeOrderStatusHandler,
        },
    ],
];
