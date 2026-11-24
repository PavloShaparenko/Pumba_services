import type { Request, Response, NextFunction } from "express";
import AppError from "../../errors/AppError";

function errorHandler(
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction,
) {
    console.error(err);

    if (err instanceof AppError) {
        return res.status(err.status).json({
            error: {
                code: err.code,
                message: err.message,
            },
        });
    }

    return res.status(500).json({
        error: {
            code: "INTERNAL",
            message: "Internal server error",
        },
    });
}

export default errorHandler;
