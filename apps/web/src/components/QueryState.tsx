import type { ReactNode } from "react";

export function QueryState({
    isLoading,
    error,
    children,
}: {
    isLoading: boolean;
    error: Error | null;
    children: ReactNode;
}) {
    if (isLoading) return <p>Loading ...</p>;
    if (error) return <p role="alert"> Error: {error.message}</p>;
    return <>{children}</>;
}
