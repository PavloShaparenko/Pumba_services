import { checkDatabase } from "../../db/health";

import AppError from "../../errors/AppError";

import type { RouteHandler } from "../types";

export const healthHandler: RouteHandler = async () => {
    try {
        await checkDatabase();
    } catch (error) {
        throw new AppError(503, "DB_UNAVAILABLE", "database is unavailable");
    }

    return {
        statusCode: 200,
        body: {
            status: "ok",
            db: "up",
        },
    };
};
