import type { HttpResponse, RouteDefinition } from "../types";

import {
    getCart,
    addCartItem,
    updateCartItem,
    removeCartItem,
} from "../../services/cartService";

import { getCartSessionCookie, createCartSessionCookie } from "../cookies";

function createCartResponse(
    result: Awaited<ReturnType<typeof getCart>>,
): HttpResponse {
    const response: HttpResponse = {
        statusCode: 200,

        body: {
            items: result.items,
        },
    };

    if (result.guestSession) {
        response.headers = {
            "Set-Cookie": createCartSessionCookie(
                result.guestSession.token,
                result.guestSession.expiresAt,
            ),
        };
    }

    return response;
}

// GET /api/v1/cart

const getCartHandler: RouteDefinition["handler"] = async (context) => {
    const result = await getCart(
        context.user?.id ?? null,
        getCartSessionCookie(context.req),
    );

    return createCartResponse(result);
};

// POST /api/v1/cart/items

const addCartItemHandler: RouteDefinition["handler"] = async (context) => {
    const result = await addCartItem(
        context.user?.id ?? null,
        getCartSessionCookie(context.req),
        context.body,
    );

    return createCartResponse(result);
};

// PATCH /api/v1/cart/items/:id

const updateCartItemHandler: RouteDefinition["handler"] = async (context) => {
    const result = await updateCartItem(
        context.user?.id ?? null,
        getCartSessionCookie(context.req),
        context.params.id,
        context.body,
    );

    return createCartResponse(result);
};

// DELETE /api/v1/cart/items/:id

const removeCartItemHandler: RouteDefinition["handler"] = async (context) => {
    const result = await removeCartItem(
        context.user?.id ?? null,
        getCartSessionCookie(context.req),
        context.params.id,
    );

    return createCartResponse(result);
};

export const cartRoutes: Array<[string, RouteDefinition]> = [
    [
        "GET /api/v1/cart",
        {
            optionalAuth: true,
            handler: getCartHandler,
        },
    ],

    [
        "POST /api/v1/cart/items",
        {
            optionalAuth: true,
            parseJson: true,
            handler: addCartItemHandler,
        },
    ],

    [
        "PATCH /api/v1/cart/items/:id",
        {
            optionalAuth: true,
            parseJson: true,
            handler: updateCartItemHandler,
        },
    ],

    [
        "DELETE /api/v1/cart/items/:id",
        {
            optionalAuth: true,
            handler: removeCartItemHandler,
        },
    ],
];
