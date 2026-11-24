import type { ServerResponse } from "node:http";

import AppError from "../errors/AppError";

export function handleHttpError(
    error: unknown,
    res: ServerResponse,
    requestId: string,
): void {
    let status = 500;
    let code = "INTERNAL";
    let message = "Internal server error";

    if (error instanceof AppError) {
        status = error.status;
        code = error.code;
        message = error.message;

        if (status >= 500) {
            console.error(`[${requestId}]`, error);
        } else {
            console.warn(`[${requestId}] ${code}: ${message}`);
        }
    } else {
        console.error(`[${requestId}] Unhandled error:`, error);
    }

    if (res.headersSent) {
        res.destroy();
        return;
    }

    res.statusCode = status;

    res.setHeader("Content-Type", "application/json; charset=utf-8");

    res.setHeader("Cache-Control", "no-store");

    res.end(
        JSON.stringify({
            error: {
                code,
                message,
            },
        }),
    );
}
