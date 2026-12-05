const currency = import.meta.env.VITE_CURRENCY || "PLN";

export function formatPrice(value: number): string {
    return new Intl.NumberFormat("pl-PL", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
    }).format(value);
}

export function formatDate(value: string): string {
    return new Intl.DateTimeFormat("pl-PL", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

export function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "Unknown error";
}
