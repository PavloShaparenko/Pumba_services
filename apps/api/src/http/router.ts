import AppError from "../errors/AppError";

import { healthHandler } from "./handlers/health";
import { categoriesHandler } from "./handlers/categories";

import type { RouteHandler } from "./types";

const routes = new Map<string, RouteHandler>([
    ["GET /healthz", healthHandler],
    ["GET /api/v1/categories", categoriesHandler],
]);

export function findRoute(method: string, pathname: string): RouteHandler {
    const key = `${method.toUpperCase()} ${pathname}`;

    const handler = routes.get(key);

    if (!handler) {
        throw new AppError(404, "NOT_FOUND", "Route not found");
    }

    return handler;
}
