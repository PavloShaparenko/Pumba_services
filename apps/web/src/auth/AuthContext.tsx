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
import {
    api,
    restoreSession,
    setAccessToken,
    subscribeToSessionExpiration,
} from "../api/client";
import type { AuthResponse, User } from "../types/api";

interface AuthContextValue {
    user: User | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>; //void = returns nothing.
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

    useEffect(
        () =>
            subscribeToSessionExpiration(() => {
                setUser(null);
                queryClient.clear();
            }),
        [queryClient],
    );

    const applyAuth = useCallback(
        (result: AuthResponse) => {
            setAccessToken(result.accessToken);
            setUser(result.user);
            void queryClient.invalidateQueries({ queryKey: ["cart"] }); // Invalidate cart query to refresh cart data after login/register. we dont wait for it to complete,so we use void to ignore the promise result.  Because we dont want to block the user from navigating to other pages while the cart data is being refreshed.
        },
        [queryClient],
    );

    useEffect(() => {
        //useEffect guarantees that that restoreSession is called only once when the component is mounted. and not on every render.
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
        //useCallBack = please remember this function and dont recreate it on every render.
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
        //also like login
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
            queryClient.removeQueries({ queryKey: ["my-orders"] }); //because we are logging out, we need to remove the queries from the cache, so that when the user logs in again, they will get fresh data. if we dont remove the queries, the user will see the old data from the cache. so we need to remove the queries from the cache when the user logs out.
            queryClient.removeQueries({ queryKey: ["my-order"] });
            queryClient.removeQueries({ queryKey: ["admin-orders"] });
            await queryClient.invalidateQueries({ queryKey: ["cart"] }); //cleaning
        }
    }, [queryClient]);

    const value = useMemo(
        //to increase rerendering after new value is set.
        () => ({ user, isLoading, login, register, logout }),
        [user, isLoading, login, register, logout],
    );

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider> //we are creating a parallel storage - context , where we can store and use data about user.
    );
}

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used inside AuthProvider"); //we need user from context , because we cannot use context outside of provider. if we try to use it outside of provider, we will get an error. so we throw an error to inform the developer that they are using the hook outside of the provider.
    return context; //when value is changing , react rerenders only the components that are using the context. so we dont need to worry about performance issues.
}
