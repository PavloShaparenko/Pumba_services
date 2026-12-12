import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import type { CartResponse } from "../types/api";
import { formatPrice } from "../utils";

interface CreatedOrder {
    id: number;
    number: string;
    status: string;
    grandTotal: number;
}

export function CheckoutPage() {
    const { user, isLoading: authLoading } = useAuth();
    const [deliveryMethod, setDeliveryMethod] = useState<
        "pickup" | "courier" | "nova_poshta"
    >("courier");
    const cart = useQuery({
        queryKey: ["cart"],
        queryFn: () => api.get<CartResponse>("/cart"),
        enabled: !authLoading,
    });
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const checkout = useMutation({
        mutationFn: (body: unknown) => api.post<CreatedOrder>("/orders", body),
        onSuccess: async (order) => {
            await queryClient.invalidateQueries({ queryKey: ["cart"] });
            navigate(
                `/order-success?number=${encodeURIComponent(order.number)}&id=${order.id}`,
            );
        },
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        checkout.mutate({
            contacts: {
                name: String(form.get("name")),
                email: String(form.get("email")),
                phone: String(form.get("phone")),
            },
            deliveryMethod,
            payload:
                deliveryMethod === "courier"
                    ? {
                          city: String(form.get("city") || ""),
                          street: String(form.get("street") || ""),
                          building: String(form.get("building") || ""),
                          apartment: String(form.get("apartment") || ""),
                      }
                    : deliveryMethod === "nova_poshta"
                      ? {
                            city: String(form.get("city") || ""),
                            novaPoshta: String(form.get("novaPoshta") || ""),
                        }
                      : {},
            paymentMethod: "cod",
            comment: String(form.get("comment") || ""),
        });
    }

    if (authLoading) return <p>Checking session...</p>;
    if (cart.isLoading) return <p>Loading cart...</p>;
    if (cart.error) return <p role="alert">{cart.error.message}</p>;
    if (!cart.data?.items.length)
        return <p>Cart is empty. Please add items first.</p>;

    const total = cart.data.items.reduce(
        (sum, item) => sum + item.price * item.qty,
        0,
    );

    return (
        <>
            <h1>Checkout</h1>
            <ul>
                {cart.data.items.map((item) => (
                    <li key={item.id}>
                        {item.productName} × {item.qty} —{" "}
                        {formatPrice(item.price * item.qty)}
                    </li>
                ))}
            </ul>
            <p>Total: {formatPrice(total)}</p>
            <form onSubmit={submit}>
                <h2>Contact Information</h2>
                <label>
                    Name
                    <input
                        name="name"
                        required
                        maxLength={100}
                        defaultValue={user?.name ?? ""}
                    />
                </label>
                <br />
                <label>
                    Email{" "}
                    <input
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                        defaultValue={user?.email ?? ""}
                    />
                </label>
                <br />
                <label>
                    Phone <input name="phone" required maxLength={32} />
                </label>
                <br />
                <h2>Shipping</h2>
                <label>
                    Method{" "}
                    <select
                        name="deliveryMethod"
                        value={deliveryMethod}
                        onChange={(event) => {
                            const value = event.target.value;
                            if (
                                value === "pickup" ||
                                value === "courier" ||
                                value === "nova_poshta"
                            ) {
                                setDeliveryMethod(value);
                            }
                        }}
                    >
                        <option value="pickup">Pickup</option>
                        <option value="courier">Courier</option>
                        <option value="nova_poshta">Nova Poshta</option>
                    </select>
                </label>
                <br />
                {deliveryMethod === "courier" && (
                    <>
                        <label>
                            City <input name="city" required />
                        </label>
                        <br />
                        <label>
                            Street <input name="street" required />
                        </label>
                        <br />
                        <label>
                            Building <input name="building" />
                        </label>
                        <br />
                        <label>
                            Apartment <input name="apartment" />
                        </label>
                        <br />
                    </>
                )}
                {deliveryMethod === "nova_poshta" && (
                    <>
                        <label>
                            City <input name="city" required />
                        </label>
                        <br />
                        <label>
                            Nova Poshta Branch{" "}
                            <input name="novaPoshta" required />
                        </label>
                        <br />
                    </>
                )}
                <h2>Payment</h2>
                <p>Cash on Delivery (COD)</p>
                <label>
                    Comment <textarea name="comment" maxLength={1000} />
                </label>
                <br />
                <button type="submit" disabled={checkout.isPending}>
                    {checkout.isPending ? "Submitting..." : "Confirm order"}
                </button>
                {checkout.error && <p role="alert">{checkout.error.message}</p>}
            </form>
        </>
    );
}
