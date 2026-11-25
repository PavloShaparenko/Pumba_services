import { randomUUID } from "node:crypto";

import type { IncomingMessage, ServerResponse } from "node:http";

import AppError from "../errors/AppError";

import { applyCors } from "./cors";
import { findRoute } from "./router";
import { handleHttpError } from "./errorHandler";

import type { HttpResponse } from "./types";

function sendJson(res: ServerResponse, response: HttpResponse): void {
    res.statusCode = response.statusCode ?? 200;

    res.setHeader("Content-Type", "application/json; charset=utf-8");

    res.setHeader("Cache-Control", "no-store");

    if (response.headers) {
        for (const [name, value] of Object.entries(response.headers)) {
            res.setHeader(name, value);
        }
    }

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
        const corsHandled = applyCors(req, res);

        if (corsHandled) {
            return;
        }

        let url: URL;

        try {
            url = new URL(req.url ?? "/", "http://localhost");
        } catch {
            throw new AppError(400, "INVALID_URL", "Invalid request URL");
        }

        const method = req.method ?? "";

        const handler = findRoute(method, url.pathname);

        const response = await handler({
            req,
            url,
            requestId,
        });

        sendJson(res, response);
    } catch (error) {
        handleHttpError(error, res, requestId);
    } finally {
        console.log(
            `[${requestId}] ${req.method} ${req.url} - ${res.statusCode} - ${Date.now() - startedAt}ms`,
        );
    }
}
