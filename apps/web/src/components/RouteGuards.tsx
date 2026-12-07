import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";

export function RequireAuth({ children }: { children: ReactNode }) {
    const { user, isLoading } = useAuth();
    const location = useLocation();
    if (isLoading) return <p>Checking session...</p>;
    if (!user)
        return (
            <Navigate to="/login" replace state={{ from: location.pathname }} />
        );
    return children;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
    const { user, isLoading } = useAuth();
    if (isLoading) return <p>Checking session...</p>;
    if (!user) return <Navigate to="/login" replace />;
    if (user.role !== "admin") return <Navigate to="/" replace />;
    return children;
}
