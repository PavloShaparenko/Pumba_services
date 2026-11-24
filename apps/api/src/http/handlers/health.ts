import type { RouteHandler } from "../types";

export const healthHandler: RouteHandler = () => {
    return {
        statusCode: 200,
        body: {
            status: "ok",
            message: "Electro shop API is working",
        },
    };
};
