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
    }

    console.error(`[${requestId}]`, error);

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
