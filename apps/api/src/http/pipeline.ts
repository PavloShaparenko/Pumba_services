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
    // Use 200 when a handler does not choose a more specific status code.
    res.statusCode = response.statusCode ?? 200;

    // Copy headers from the handler before writing the response body.
    if (response.headers) {
        for (const [name, value] of Object.entries(response.headers)) {
            res.setHeader(name, value);
        }
    }

    // 204 and 304 responses must not include a response body.
    if (res.statusCode === 204 || res.statusCode === 304) {
        res.end();
        return;
    }

    // All other responses use JSON, and should not be stored by a cache.
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    res.setHeader("Cache-Control", "no-store");

    res.end(JSON.stringify(response.body ?? null));
}

export async function handleRequest(
    req: IncomingMessage,
    res: ServerResponse,
): Promise<void> {
    const requestId = randomUUID();

    // This id is also included in the logs, so a failed request is easier to trace.
    res.setHeader("X-Request-Id", requestId);

    const startedAt = Date.now();

    try {
        // CORS must run first, so browser preflight requests can finish before routing.

        const corsHandled = applyCors(req, res);

        if (corsHandled) {
            return;
        }

        // req.url is usually a path, not a full URL, so provide a base URL to parse it.

        let url: URL;

        try {
            // req.url is usually a path without a host, so provide a base URL to parse it.
            url = new URL(req.url ?? "/", "http://localhost");
        } catch {
            throw new AppError(400, "INVALID_URL", "Invalid request URL");
        }

        // Find a route by HTTP method and pathname; the match also contains URL parameters.

        // Use an empty method if it is missing; the router will then return a 404.
        const match = findRoute(req.method ?? "", url.pathname);

        const route = match.route;

        const context: HttpContext = {
            req,
            url,
            requestId,
            params: match.params,
        };

        // Only parse a JSON body for routes that declare they need one.

        if (route.parseJson) {
            context.body = await parseJson(req);
        }

        // Check authentication after parsing, before any protected handler runs.

        if (route.authRequired) {
            await authRequired(context);
        } else if (route.optionalAuth) {
            await authOptional(context);
        }

        // The handler contains the route-specific work and returns a response description.

        const response = await route.handler(context);

        // Convert that description into an actual HTTP response.

        sendJson(res, response);
    } catch (error) {
        // Keep error formatting in one place so all routes return errors consistently.
        if (!req.complete && !req.destroyed) {
            //Read the rest in background so the error response can be sent.
            req.resume();
        }

        handleHttpError(error, res, requestId);
    } finally {
        // Log even when routing or a handler fails, including the total request time.
        console.log(
            `[${requestId}] ${req.method} ${req.url} - ${res.statusCode} - ${Date.now() - startedAt}ms`,
        );
    }
}
