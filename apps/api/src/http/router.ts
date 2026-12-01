// import AppError from "../errors/AppError";

// import type { RouteDefinition, RouteMatch } from "./types";

// import { healthHandler } from "./handlers/health";
// import { categoriesHandler } from "./handlers/categories";

// import { authRoutes } from "./routes/auth";
// import { meRoutes } from "./routes/me";
// import { catalogRoutes } from "./routes/catalog";

// interface RouteEntry {
//     method: string;
//     path: string;
//     definition: RouteDefinition;
// }

// function convertRoutes(routes: Array<[string, RouteDefinition]>): RouteEntry[] {
//     return routes.map(([key, definition]) => {
//         const separator = key.indexOf(" ");

//         return {
//             method: key.slice(0, separator),
//             path: key.slice(separator + 1),
//             definition,
//         };
//     });
// }

// const routes: RouteEntry[] = [
//     {
//         method: "GET",
//         path: "/healthz",
//         definition: {
//             handler: healthHandler,
//         },
//     },

//     {
//         method: "GET",
//         path: "/api/v1/categories",
//         definition: {
//             handler: categoriesHandler,
//         },
//     },

//     ...convertRoutes(authRoutes),
//     ...convertRoutes(meRoutes),
//     ...convertRoutes(catalogRoutes),
// ];

// function matchPath(
//     pattern: string,
//     pathname: string,
// ): Record<string, string> | null {
//     const patternParts = pattern.split("/").filter(Boolean);
//     const pathParts = pathname.split("/").filter(Boolean);

//     if (patternParts.length !== pathParts.length) {
//         return null;
//     }

//     const params: Record<string, string> = {};

//     for (let i = 0; i < patternParts.length; i++) {
//         const patternPart = patternParts[i];
//         const pathPart = pathParts[i];

//         if (patternPart.startsWith(":")) {
//             try {
//                 params[patternPart.slice(1)] = decodeURIComponent(pathPart);
//             } catch {
//                 throw new AppError(400, "INVALID_URL", "Invalid URL parameter");
//             }

//             continue;
//         }

//         if (patternPart !== pathPart) {
//             return null;
//         }
//     }

//     return params;
// }

// export function findRoute(method: string, pathname: string): RouteMatch {
//     for (const route of routes) {
//         if (route.method !== method.toUpperCase()) {
//             continue;
//         }

//         const params = matchPath(route.path, pathname);

//         if (params !== null) {
//             return {
//                 route: route.definition,
//                 params,
//             };
//         }
//     }

//     throw new AppError(404, "NOT_FOUND", "Route not found");
// }

import AppError from "../errors/AppError";

import type { RouteDefinition, RouteMatch } from "./types";

import { healthHandler } from "./handlers/health";
import { categoriesHandler } from "./handlers/categories";

import { authRoutes } from "./routes/auth";
import { meRoutes } from "./routes/me";
import { catalogRoutes } from "./routes/catalog";
import { cartRoutes } from "./routes/cart";

interface RouteEntry {
    method: string;
    path: string;
    definition: RouteDefinition;
}

function convertRoutes(routes: Array<[string, RouteDefinition]>): RouteEntry[] {
    return routes.map(([key, definition]) => {
        const separator = key.indexOf(" ");

        return {
            method: key.slice(0, separator),
            path: key.slice(separator + 1),
            definition,
        };
    });
}

const routes: RouteEntry[] = [
    {
        method: "GET",
        path: "/healthz",
        definition: {
            handler: healthHandler,
        },
    },

    {
        method: "GET",
        path: "/api/v1/categories",
        definition: {
            handler: categoriesHandler,
        },
    },

    ...convertRoutes(authRoutes),
    ...convertRoutes(meRoutes),
    ...convertRoutes(catalogRoutes),
    ...convertRoutes(cartRoutes),
];

function matchPath(
    pattern: string,
    pathname: string,
): Record<string, string> | null {
    const patternParts = pattern.split("/").filter(Boolean);
    const pathParts = pathname.split("/").filter(Boolean);

    if (patternParts.length !== pathParts.length) {
        return null;
    }

    const params: Record<string, string> = {};

    for (let i = 0; i < patternParts.length; i++) {
        const patternPart = patternParts[i];
        const pathPart = pathParts[i];

        if (patternPart.startsWith(":")) {
            try {
                params[patternPart.slice(1)] = decodeURIComponent(pathPart);
            } catch {
                throw new AppError(400, "INVALID_URL", "Invalid URL parameter");
            }

            continue;
        }

        if (patternPart !== pathPart) {
            return null;
        }
    }

    return params;
}

export function findRoute(method: string, pathname: string): RouteMatch {
    for (const route of routes) {
        if (route.method !== method.toUpperCase()) {
            continue;
        }

        const params = matchPath(route.path, pathname);

        if (params !== null) {
            return {
                route: route.definition,
                params,
            };
        }
    }

    throw new AppError(404, "NOT_FOUND", "Route not found");
}
