import type { HttpResponse, RouteDefinition } from "../types";

import {
    register,
    login,
    refreshAuthSession,
    logout,
} from "../../services/authService";

import { mergeGuestCartIntoUser } from "../../services/cartService";

import {
    getRefreshCookie,
    createRefreshCookie,
    clearRefreshCookie,
    getCartSessionCookie,
    clearCartSessionCookie,
} from "../cookies";

function createAuthResponse(
    result: Awaited<ReturnType<typeof register>>,
    statusCode: number,
    additionalCookies: string[] = [],
): HttpResponse {
    return {
        statusCode,

        body: {
            user: result.user,
            accessToken: result.accessToken,
        },

        headers: {
            "Set-Cookie": [
                createRefreshCookie(result.refreshToken, result.expiresAt),
                ...additionalCookies,
            ],
        },
    };
}

// =========================================
// REGISTER
// =========================================

const registerHandler: RouteDefinition["handler"] = async (context) => {
    const result = await register(context.body);

    const guestCartToken = getCartSessionCookie(context.req); //to remember the guest cart token from the cookie

    if (guestCartToken) {
        await mergeGuestCartIntoUser(result.user.id, guestCartToken);
    }

    const additionalCookies = guestCartToken ? [clearCartSessionCookie()] : [];

    return createAuthResponse(result, 201, additionalCookies);
};

// =========================================
// LOGIN + CART MERGE
// =========================================

const loginHandler: RouteDefinition["handler"] = async (context) => {
    const result = await login(context.body);

    const guestCartToken = getCartSessionCookie(context.req);

    if (guestCartToken) {
        await mergeGuestCartIntoUser(result.user.id, guestCartToken);
    }

    const additionalCookies = guestCartToken ? [clearCartSessionCookie()] : [];

    return createAuthResponse(result, 200, additionalCookies);
};

// =========================================
// REFRESH
// =========================================

const refreshHandler: RouteDefinition["handler"] = async (context) => {
    const refreshToken = getRefreshCookie(context.req);

    const result = await refreshAuthSession(refreshToken);

    return createAuthResponse(result, 200);
};

// =========================================
// LOGOUT
// =========================================

const logoutHandler: RouteDefinition["handler"] = async (context) => {
    const refreshToken = getRefreshCookie(context.req);

    await logout(refreshToken);

    return {
        statusCode: 204,

        headers: {
            "Set-Cookie": clearRefreshCookie(),
        },
    };
};

export const authRoutes: Array<[string, RouteDefinition]> = [
    [
        "POST /api/v1/auth/register",
        {
            parseJson: true,
            handler: registerHandler,
        },
    ],

    [
        "POST /api/v1/auth/login",
        {
            parseJson: true,
            handler: loginHandler,
        },
    ],

    [
        "POST /api/v1/auth/refresh",
        {
            handler: refreshHandler,
        },
    ],

    [
        "POST /api/v1/auth/logout",
        {
            handler: logoutHandler,
        },
    ],
];
