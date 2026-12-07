import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import type { CartResponse } from "../types/api";
import { QueryState } from "../components/QueryState";
import { formatPrice } from "../utils";

export function CartPage() {
    const queryClient = useQueryClient();
    const { isLoading } = useAuth();
    const cart = useQuery({
        queryKey: ["cart"],
        queryFn: () => api.get<CartResponse>("/cart"),
        enabled: !isLoading,
    });
    const refreshCart = async () =>
        queryClient.invalidateQueries({ queryKey: ["cart"] });
    const update = useMutation({
        mutationFn: ({ id, qty }: { id: number; qty: number }) =>
            api.patch<CartResponse>(`/cart/items/${id}`, { qty }),
        onSuccess: refreshCart,
    });
    const remove = useMutation({
        mutationFn: (id: number) =>
            api.delete<CartResponse>(`/cart/items/${id}`),
        onSuccess: refreshCart,
    });

    if (isLoading) return <p>Checking session...</p>;
    const items = cart.data?.items ?? [];
    const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

    return (
        <>
            <h1>Cart</h1>
            <QueryState isLoading={cart.isLoading} error={cart.error}>
                {items.length === 0 ? (
                    <p>
                        Your cart is empty.{" "}
                        <Link to="/catalog">Go to catalog</Link>
                    </p>
                ) : (
                    <>
                        {items.map((item) => (
                            <article key={item.id}>
                                {item.imageUrl && (
                                    <img
                                        src={item.imageUrl}
                                        alt={item.productName}
                                        width="100"
                                    />
                                )}
                                <h2>
                                    <Link to={`/products/${item.slug}`}>
                                        {item.productName}
                                    </Link>
                                </h2>
                                <p>SKU: {item.sku}</p>
                                <p>Price: {formatPrice(item.price)}</p>
                                <p>
                                    Quantity:{" "}
                                    <button
                                        type="button"
                                        disabled={update.isPending}
                                        onClick={() =>
                                            update.mutate({
                                                id: item.id,
                                                qty: item.qty - 1,
                                            })
                                        }
                                    >
                                        −
                                    </button>{" "}
                                    {item.qty}{" "}
                                    <button
                                        type="button"
                                        disabled={
                                            update.isPending ||
                                            item.qty >= item.stock
                                        }
                                        onClick={() =>
                                            update.mutate({
                                                id: item.id,
                                                qty: item.qty + 1,
                                            })
                                        }
                                    >
                                        +
                                    </button>
                                </p>
                                <p>
                                    Subtotal:{" "}
                                    {formatPrice(item.price * item.qty)}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => remove.mutate(item.id)}
                                >
                                    Remove
                                </button>
                                {item.stock < item.qty && (
                                    <p role="alert">
                                        Only {item.stock} left in stock.
                                    </p>
                                )}
                            </article>
                        ))}
                        <h2>Total: {formatPrice(total)}</h2>
                        <p>
                            <Link to="/checkout">Proceed to checkout</Link>
                        </p>
                    </>
                )}
                {(update.error || remove.error) && (
                    <p role="alert">
                        {(update.error || remove.error)?.message}
                    </p>
                )}
            </QueryState>
        </>
    );
}
