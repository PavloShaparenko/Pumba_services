import type { RouteDefinition } from "../types";

import {
    register,
    login,
    refreshAuthSession,
    logout,
} from "../../services/authService";

import {
    getRefreshCookie,
    createRefreshCookie,
    clearRefreshCookie,
} from "../cookies";

function createAuthResponse(
    result: Awaited<ReturnType<typeof register>>,
    statusCode: number,
) {
    return {
        statusCode,

        body: {
            user: result.user,
            accessToken: result.accessToken,
        },

        headers: {
            "Set-Cookie": createRefreshCookie(
                result.refreshToken,
                result.expiresAt,
            ),
        },
    };
}

const registerHandler: RouteDefinition["handler"] = async (context) => {
    const result = await register(context.body);

    return createAuthResponse(result, 201);
};

const loginHandler: RouteDefinition["handler"] = async (context) => {
    const result = await login(context.body);

    return createAuthResponse(result, 200);
};

const refreshHandler: RouteDefinition["handler"] = async (context) => {
    const refreshToken = getRefreshCookie(context.req);

    const result = await refreshAuthSession(refreshToken);

    return createAuthResponse(result, 200);
};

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
