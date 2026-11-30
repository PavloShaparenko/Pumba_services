import { randomUUID } from "node:crypto";

import type { IncomingMessage, ServerResponse } from "node:http";

import AppError from "../errors/AppError";

import { applyCors } from "./cors";
import { findRoute } from "./router";
import { handleHttpError } from "./errorHandler";

import { parseJson } from "./middlewares/parseJson";
import { authRequired } from "./middlewares/authRequired";

import type { HttpContext, HttpResponse } from "./types";

function sendJson(res: ServerResponse, response: HttpResponse): void {
    res.statusCode = response.statusCode ?? 200;

    if (response.headers) {
        for (const [name, value] of Object.entries(response.headers)) {
            res.setHeader(name, value);
        }
    }

    // 204 не должен содержать тело ответа.
    if (res.statusCode === 204 || res.statusCode === 304) {
        res.end();
        return;
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");

    res.setHeader("Cache-Control", "no-store");

    res.end(JSON.stringify(response.body ?? null));
}

export async function handleRequest(
    req: IncomingMessage,
    res: ServerResponse,
): Promise<void> {
    const requestId = randomUUID();

    res.setHeader("X-Request-Id", requestId);

    const startedAt = Date.now();

    try {
        // 1. CORS
        const corsHandled = applyCors(req, res);

        if (corsHandled) {
            return;
        }

        // 2. URL
        let url: URL;

        try {
            url = new URL(req.url ?? "/", "http://localhost");
        } catch {
            throw new AppError(400, "INVALID_URL", "Invalid request URL");
        }

        // 3. Router
        const route = findRoute(req.method ?? "", url.pathname);

        const context: HttpContext = {
            req,
            url,
            requestId,
        };

        // 4. JSON Middleware
        if (route.parseJson) {
            context.body = await parseJson(req);
        }

        // 5. Authentication Middleware
        if (route.authRequired) {
            await authRequired(context);
        }

        // 6. Handler
        const response = await route.handler(context);

        // 7. Response
        sendJson(res, response);
    } catch (error) {
        // 8. Error Handler
        handleHttpError(error, res, requestId);
    } finally {
        console.log(
            `[${requestId}] ${req.method} ${req.url} - ${res.statusCode} - ${Date.now() - startedAt}ms`,
        );
    }
}
