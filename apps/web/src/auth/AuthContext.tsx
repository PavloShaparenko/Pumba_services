import { useQueryClient } from "@tanstack/react-query";
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import { api, restoreSession, setAccessToken } from "../api/client";
import type { AuthResponse, User } from "../types/api";

interface AuthContextValue {
    user: User | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (data: {
        name: string;
        email: string;
        password: string;
        phone?: string;
    }) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const applyAuth = useCallback(
        (result: AuthResponse) => {
            setAccessToken(result.accessToken);
            setUser(result.user);
            void queryClient.invalidateQueries({ queryKey: ["cart"] });
        },
        [queryClient],
    );

    useEffect(() => {
        let mounted = true;
        void restoreSession()
            .then((result) => {
                if (mounted && result) setUser(result.user);
            })
            .finally(() => {
                if (mounted) setIsLoading(false);
            });
        return () => {
            mounted = false;
        };
    }, []);

    const login = useCallback(
        async (email: string, password: string) => {
            const result = await api.post<AuthResponse>("/auth/login", {
                email,
                password,
            });
            applyAuth(result);
        },
        [applyAuth],
    );

    const register = useCallback(
        async (data: {
            name: string;
            email: string;
            password: string;
            phone?: string;
        }) => {
            const result = await api.post<AuthResponse>("/auth/register", data);
            applyAuth(result);
        },
        [applyAuth],
    );

    const logout = useCallback(async () => {
        try {
            await api.post<void>("/auth/logout");
        } finally {
            setAccessToken(null);
            setUser(null);
            await queryClient.invalidateQueries({ queryKey: ["cart"] });
        }
    }, [queryClient]);

    const value = useMemo(
        () => ({ user, isLoading, login, register, logout }),
        [user, isLoading, login, register, logout],
    );

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
}

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used inside AuthProvider");
    return context;
}
