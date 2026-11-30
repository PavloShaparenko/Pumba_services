import type { RouteDefinition } from "../types";

import AppError from "../../errors/AppError";

const meHandler: RouteDefinition["handler"] = async (context) => {
    if (!context.user) {
        throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    return {
        statusCode: 200,

        body: {
            user: context.user,
        },
    };
};

export const meRoutes: Array<[string, RouteDefinition]> = [
    [
        "GET /api/v1/me",
        {
            authRequired: true,
            handler: meHandler,
        },
    ],
];
