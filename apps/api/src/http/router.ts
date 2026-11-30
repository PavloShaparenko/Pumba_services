import AppError from "../errors/AppError";

import { healthHandler } from "./handlers/health";
import { categoriesHandler } from "./handlers/categories";

import { authRoutes } from "./routes/auth";
import { meRoutes } from "./routes/me";

import type { RouteDefinition } from "./types";

const routes = new Map<string, RouteDefinition>();

// Health
routes.set("GET /healthz", {
    handler: healthHandler,
});

// Categories
routes.set("GET /api/v1/categories", {
    handler: categoriesHandler,
});

// Auth
for (const [key, route] of authRoutes) {
    routes.set(key, route);
}

// Me
for (const [key, route] of meRoutes) {
    routes.set(key, route);
}

export function findRoute(method: string, pathname: string): RouteDefinition {
    const key = `${method.toUpperCase()} ${pathname}`;

    const route = routes.get(key);

    if (!route) {
        throw new AppError(404, "NOT_FOUND", "Route not found");
    }

    return route;
}
