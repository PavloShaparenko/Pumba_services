import type { IncomingMessage } from "node:http";

import type { PublicUser } from "../db/users";

export interface HttpContext {
    req: IncomingMessage;
    url: URL;
    requestId: string;

    params: Record<string, string>;

    body?: unknown;

    user?: PublicUser;
}

export interface HttpResponse {
    statusCode?: number;
    body?: unknown;

    headers?: Record<string, string | string[]>;
}

export type RouteHandler = (
    context: HttpContext,
) => Promise<HttpResponse> | HttpResponse;

export interface RouteDefinition {
    handler: RouteHandler;

    parseJson?: boolean;

    authRequired?: boolean;

    optionalAuth?: boolean;
}

export interface RouteMatch {
    route: RouteDefinition;
    params: Record<string, string>;
}
