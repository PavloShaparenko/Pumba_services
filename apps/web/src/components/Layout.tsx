import { useState, type FormEvent } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { CartResponse } from "../types/api";

export function Layout() {
    const { user, logout, isLoading } = useAuth();
    const [query, setQuery] = useState("");
    const navigate = useNavigate();
    const { data: cart } = useQuery({
        queryKey: ["cart"],
        queryFn: () => api.get<CartResponse>("/cart"),
        staleTime: 30_000,
        enabled: !isLoading,
    });

    function submitSearch(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const value = query.trim();
        if (value) navigate(`/search?q=${encodeURIComponent(value)}`);
    }

    async function handleLogout() {
        await logout();
        navigate("/");
    }

    return (
        <>
            <header>
                <p>
                    <Link to="/">Electro Shop</Link>
                </p>
                <nav>
                    <Link to="/catalog">Catalog</Link>
                    {" | "}
                    <Link to="/cart">
                        Cart (
                        {cart?.items.reduce((sum, item) => sum + item.qty, 0) ??
                            0}
                        )
                    </Link>
                    {" | "}
                    {user ? (
                        <>
                            <Link to="/account/orders">My Orders</Link>
                            {" | "}
                            {user.role === "admin" && (
                                <>
                                    <Link to="/admin/products">Products</Link>
                                    {" | "}
                                    <Link to="/admin/orders">Orders</Link>
                                    {" | "}
                                </>
                            )}
                            <span>{user.name}</span>
                            {" | "}
                            <button
                                type="button"
                                onClick={() => void handleLogout()}
                            >
                                Exit
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login">Login</Link>
                            {" | "}
                            <Link to="/register">Registration</Link>
                        </>
                    )}
                </nav>
                <form onSubmit={submitSearch}>
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search products"
                    />
                    <button type="submit">Find</button>
                </form>
            </header>
            <main>
                <Outlet />
            </main>
            <footer>
                <p>Electro Shop — basic version</p>
            </footer>
        </>
    );
}
