import type { IncomingMessage } from "node:http";

import AppError from "../../errors/AppError";

const MAX_BODY_SIZE = 16 * 1024;

export async function parseJson(req: IncomingMessage): Promise<unknown> {
    const contentType = req.headers["content-type"]
        ?.split(";")[0]
        .trim()
        .toLowerCase();

    if (contentType !== "application/json" && !contentType?.endsWith("+json")) {
        throw new AppError(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Content-Type must be application/json",
        );
    }

    const chunks: Buffer[] = [];

    let totalSize = 0;
    let exceeded = false;

    for await (const chunk of req) {
        //because we receive infortmation in chunks as a stream
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);

        totalSize += buffer.length;

        if (totalSize > MAX_BODY_SIZE) {
            exceeded = true;
            chunks.length = 0;
            continue;
        }

        if (!exceeded) {
            chunks.push(buffer);
        }
    }

    if (exceeded) {
        throw new AppError(
            413,
            "PAYLOAD_TOO_LARGE",
            "Request body is too large",
        );
    }

    if (totalSize === 0) {
        throw new AppError(400, "INVALID_JSON", "Request body is required");
    }

    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
    } catch {
        throw new AppError(400, "INVALID_JSON", "Invalid JSON body");
    }
}
