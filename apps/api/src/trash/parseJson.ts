// import type { IncomingMessage } from "node:http";

// import AppError from "../errors/AppError";

// const MAX_BODY_SIZE = 1024 * 1024; // 1 MB

// export async function parseJson(
//     req: IncomingMessage,
//     maxBytes = MAX_BODY_SIZE,
// ): Promise<unknown> {
//     const contentType = req.headers["content-type"];

//     if (
//         !contentType ||
//         !/^application\/(?:[a-z0-9.+-]+\+)?json(?:\s*;|$)/i.test(contentType)
//     ) {
//         throw new AppError(
//             415,
//             "UNSUPPORTED_MEDIA_TYPE",
//             "Content-Type must be application/json",
//         );
//     }

//     const chunks: Buffer[] = [];

//     let totalSize = 0;
//     let exceeded = false;

//     for await (const chunk of req) {
//         const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);

//         totalSize += buffer.length;

//         if (totalSize > maxBytes) {
//             exceeded = true;
//             chunks.length = 0;
//             continue;
//         }

//         if (!exceeded) {
//             chunks.push(buffer);
//         }
//     }

//     if (exceeded) {
//         throw new AppError(
//             413,
//             "PAYLOAD_TOO_LARGE",
//             "Request body is too large",
//         );
//     }

//     if (totalSize === 0) {
//         return undefined;
//     }

//     const rawBody = Buffer.concat(chunks).toString("utf-8");

//     try {
//         return JSON.parse(rawBody);
//     } catch {
//         throw new AppError(400, "INVALID_JSON", "Invalid JSON body");
//     }
// }
