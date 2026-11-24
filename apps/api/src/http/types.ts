import type { IncomingMessage } from "node:http";

export interface HttpContext {
    req: IncomingMessage;
    url: URL;
    requestId: string;
}

export interface HttpResponse {
    statusCode?: number;
    body: unknown;
    headers?: Record<string, string>;
}
export type RouteHandler = (
    context: HttpContext,
) => Promise<HttpResponse> | HttpResponse;
