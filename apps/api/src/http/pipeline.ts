import { randomUUID } from "node:crypto";

import type { IncomingMessage, ServerResponse } from "node:http";

import AppError from "../errors/AppError";

import { applyCors } from "./cors";
import { findRoute } from "./router";
import { handleHttpError } from "./errorHandler";

import { parseJson } from "./middlewares/parseJson";

import { authRequired, authOptional } from "./middlewares/authRequired";

import type { HttpContext, HttpResponse } from "./types";

function sendJson(res: ServerResponse, response: HttpResponse): void {
    res.statusCode = response.statusCode ?? 200;

    if (response.headers) {
        for (const [name, value] of Object.entries(response.headers)) {
            res.setHeader(name, value);
        }
    }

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
        // CORS

        const corsHandled = applyCors(req, res);

        if (corsHandled) {
            return;
        }

        // URL

        let url: URL;

        try {
            url = new URL(req.url ?? "/", "http://localhost");
        } catch {
            throw new AppError(400, "INVALID_URL", "Invalid request URL");
        }

        // ROUTER

        const match = findRoute(req.method ?? "", url.pathname);

        const route = match.route;

        const context: HttpContext = {
            req,
            url,
            requestId,
            params: match.params,
        };

        // JSON

        if (route.parseJson) {
            context.body = await parseJson(req);
        }

        // AUTH

        if (route.authRequired) {
            await authRequired(context);
        } else if (route.optionalAuth) {
            await authOptional(context);
        }

        // HANDLER

        const response = await route.handler(context);

        // RESPONSE

        sendJson(res, response);
    } catch (error) {
        handleHttpError(error, res, requestId);
    } finally {
        console.log(
            `[${requestId}] ${req.method} ${req.url} - ${res.statusCode} - ${Date.now() - startedAt}ms`,
        );
    }
}
