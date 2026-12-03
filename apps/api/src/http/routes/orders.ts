import type { RouteDefinition } from "../types";
import { getCartSessionCookie } from "../cookies";

import {
    createOrder,
    getMyOrders,
    getMyOrder,
} from "../../services/orderService";

const createOrderHandler: RouteDefinition["handler"] = async (context) => {
    const result = await createOrder(
        context.user?.id ?? null,
        getCartSessionCookie(context.req),
        context.body,
    );

    return {
        statusCode: 201,
        body: result,
    };
};

const listOrdersHandler: RouteDefinition["handler"] = async (context) => ({
    statusCode: 200,
    body: { items: await getMyOrders(context.user!.id) },
});

const getOrderHandler: RouteDefinition["handler"] = async (context) => ({
    statusCode: 200,
    body: await getMyOrder(context.user!.id, context.params.id),
});

export const orderRoutes: Array<[string, RouteDefinition]> = [
    [
        "POST /api/v1/orders",
        {
            optionalAuth: true,
            parseJson: true,
            handler: createOrderHandler,
        },
    ],
    [
        "GET /api/v1/orders",
        {
            authRequired: true,
            handler: listOrdersHandler,
        },
    ],
    [
        "GET /api/v1/orders/:id",
        {
            authRequired: true,
            handler: getOrderHandler,
        },
    ],
];
