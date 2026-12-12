import type { IncomingMessage, ServerResponse } from "node:http";

import env from "../config/env";

export function applyCors(req: IncomingMessage, res: ServerResponse): boolean {
    const origin = req.headers.origin;
    if (origin) {
        // Tell caches that the CORS response can differ for different origins.
        res.setHeader("Vary", "Origin");
    }

    // Browsers allow the configured frontend origin to read API responses.
    if (origin === env.CORS_ORIGIN) {
        res.setHeader("Access-Control-Allow-Origin", env.CORS_ORIGIN);

        // Browsers need this header to send cookies with cross-origin requests.
        res.setHeader("Access-Control-Allow-Credentials", "true");

        res.setHeader(
            "Access-Control-Allow-Methods",
            "GET, POST,PUT, PATCH, DELETE, OPTIONS", //added put bacausse we have put method in admin routes
        );

        res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, X-Request-Id",
        );

        // Let frontend JavaScript read this response header.
        res.setHeader("Access-Control-Expose-Headers", "X-Request-Id");
    }

    // Preflight asks permission before the browser sends some cross-origin requests.
    if (req.method === "OPTIONS") {
        res.statusCode = 204;
        res.end();

        // Signal to the pipeline that this request is already complete.
        return true;
    }

    // Normal requests continue through routing and their route handler.
    return false;
}
