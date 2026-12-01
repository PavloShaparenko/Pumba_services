import type { IncomingMessage, ServerResponse } from "node:http";

import env from "../config/env";

export function applyCors(req: IncomingMessage, res: ServerResponse): boolean {
    const origin = req.headers.origin;
    if (origin) {
        res.setHeader("Vary", "Origin");
    }

    if (origin === env.CORS_ORIGIN) {
        res.setHeader("Access-Control-Allow-Origin", env.CORS_ORIGIN);

        res.setHeader("Access-Control-Allow-Credentials", "true");

        res.setHeader(
            "Access-Control-Allow-Methods",
            "GET, POST, PATCH, DELETE, OPTIONS",
        );

        res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, X-Request-Id",
        );

        res.setHeader("Access-Control-Expose-Headers", "X-Request-Id");
    }

    if (req.method === "OPTIONS") {
        res.statusCode = 204;
        res.end();

        return true;
    }

    return false;
}
