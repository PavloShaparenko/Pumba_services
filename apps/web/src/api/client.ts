import type { AuthResponse } from "../types/api";

const API_BASE = (
    import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1"
).replace(/\/$/, "");

let accessToken: string | null = null; //after f5 is null. token is not stored in local storage.(XSS-atack)
let refreshPromise: Promise<AuthResponse | null> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
    accessToken = token;
}

export function subscribeToSessionExpiration(
    handler: () => void,
): () => void {
    sessionExpiredHandler = handler;
    return () => {
        if (sessionExpiredHandler === handler) sessionExpiredHandler = null;
    };
}

export class ApiError extends Error {
    status: number;
    code: string;

    constructor(message: string, status: number, code = "API_ERROR") {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
    }
}

async function readError(response: Response): Promise<ApiError> {
    let message = `Request failed (${response.status})`;
    let code = "API_ERROR";
    try {
        const body = (await response.json()) as {
            //we need to know the type of body.error to avoid TS error. but we dont know the exact type of body.error, so we use optional chaining to access message and code properties safely.
            error?: { message?: string; code?: string };
        };
        message = body.error?.message || message;
        code = body.error?.code || code;
    } catch {
        // The API may return an empty or non-JSON response.
    }
    return new ApiError(message, response.status, code);
}

async function refreshSession(): Promise<AuthResponse | null> {
    if (!refreshPromise) {
        refreshPromise = (async () => {
            //we start function immediately after defining it. IIFE (Immediately Invoked Function Expression) - (...)().
            // we do this to avoid creating a new promise every time refreshSession is called. we want to reuse the same promise until it resolves or rejects.
            try {
                const response = await fetch(`${API_BASE}/auth/refresh`, {
                    method: "POST",
                    credentials: "include",
                });
                if (!response.ok) {
                    if (response.status === 401) {
                        setAccessToken(null);
                        sessionExpiredHandler?.();
                    }
                    return null;
                }
                const result = (await response.json()) as AuthResponse;
                setAccessToken(result.accessToken);
                return result;
            } catch {
                return null;
            } finally {
                refreshPromise = null; //cleaning , so that next time refreshSession is called, a new promise is created.
            }
        })();
    }
    return refreshPromise;
}

export async function restoreSession(): Promise<AuthResponse | null> {
    return refreshSession();
}

export async function apiRequest<T>( //generic
    path: string,
    init: RequestInit = {},
    options: { retryAuth?: boolean } = {},
): Promise<T> {
    const headers = new Headers(init.headers); //Headers makes content-type = Content-Type
    if (init.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }
    if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`);
    }

    const send = (requestHeaders: Headers) =>
        fetch(`${API_BASE}${path}`, {
            ...init,
            headers: requestHeaders,
            credentials: "include",
        });

    let response = await send(headers);
    const skipRefresh =
        path.startsWith("/auth/") || options.retryAuth === false; //if login failed we dont need to refresh token

    if (response.status === 401 && !skipRefresh) {
        const refreshed = await refreshSession();
        if (refreshed) {
            const retryHeaders = new Headers(init.headers);
            if (init.body && !retryHeaders.has("Content-Type")) {
                retryHeaders.set("Content-Type", "application/json");
            }
            retryHeaders.set(
                "Authorization",
                `Bearer ${refreshed.accessToken}`,
            );
            response = await send(retryHeaders);
        } else {
            setAccessToken(null);
        }
    }

    if (!response.ok) {
        throw await readError(response); //readEroor makes possible for React Query to catch the error and display it in the UI.
    }
    if (response.status === 204) return undefined as T; //204 = no content, so we return undefined as T(generic). because  we dont know what type it is
    return (await response.json()) as T;
}

export const api = {
    get: <T>(path: string) => apiRequest<T>(path),
    post: <T>(
        path: string,
        body?: unknown, //unknown ,beacause for example logout doesnt give as any body
    ) =>
        apiRequest<T>(path, {
            method: "POST",
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
    patch: <T>(path: string, body: unknown) =>
        apiRequest<T>(path, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),
    put: <T>(path: string, body: unknown) =>
        apiRequest<T>(path, {
            method: "PUT",
            body: JSON.stringify(body),
        }),
    delete: <T>(path: string) => apiRequest<T>(path, { method: "DELETE" }),
};

export const apiConfig = { baseUrl: API_BASE };
