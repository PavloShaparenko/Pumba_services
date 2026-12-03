import AppError from "../errors/AppError";

export const ORDER_STATUSES = [
    "new",
    "confirmed",
    "assembling",
    "ready",
    "shipped",
    "done",
    "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
    new: ["confirmed", "cancelled"],
    confirmed: ["assembling", "cancelled"],
    assembling: ["ready", "shipped", "cancelled"],
    ready: ["shipped", "done"],
    shipped: ["done"],
    done: [],
    cancelled: [],
};

export function assertOrderTransition(
    from: string,
    to: string,
): asserts to is OrderStatus {
    if (!ORDER_STATUSES.includes(to as OrderStatus)) {
        throw new AppError(422, "VALIDATION_ERROR", "Unknown order status");
    }

    if (!transitions[from as OrderStatus]?.includes(to as OrderStatus)) {
        throw new AppError(
            409,
            "INVALID_ORDER_TRANSTION",
            `Cannot change order status from '${from}' to '${to}'`,
        );
    }
}
