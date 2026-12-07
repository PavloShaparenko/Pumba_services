import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { AdminOrder, OrderStatus } from "../types/api";
import { QueryState } from "../components/QueryState";
import { formatDate, formatPrice } from "../utils";

const transitions: Record<OrderStatus, OrderStatus[]> = {
    new: ["confirmed", "cancelled"],
    confirmed: ["assembling", "cancelled"],
    assembling: ["ready", "shipped", "cancelled"],
    ready: ["shipped", "done"],
    shipped: ["done"],
    done: [],
    cancelled: [],
};

export function AdminOrdersPage() {
    const [status, setStatus] = useState("");
    const [notice, setNotice] = useState("");
    const queryClient = useQueryClient();
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const orders = useQuery({
        queryKey: ["admin-orders", status],
        queryFn: () =>
            api.get<{ items: AdminOrder[] }>(`/admin/orders${query}`),
    });
    const update = useMutation({
        mutationFn: ({ id, toStatus }: { id: number; toStatus: OrderStatus }) =>
            api.patch<{ item: { id: number; status: OrderStatus } }>(
                `/admin/orders/${id}/status`,
                { toStatus },
            ),
        onSuccess: async ({ item }) => {
            setNotice(`Order #${item.id}: status changed to ${item.status}`);
            await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
        },
        onError: (error: Error) => setNotice(error.message),
    });

    return (
        <>
            <h1>Admin: Orders</h1>
            <label>
                Filter by status{" "}
                <select
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                >
                    <option value="">All statuses</option>
                    {(
                        [
                            "new",
                            "confirmed",
                            "assembling",
                            "ready",
                            "shipped",
                            "done",
                            "cancelled",
                        ] as OrderStatus[]
                    ).map((value) => (
                        <option key={value} value={value}>
                            {value}
                        </option>
                    ))}
                </select>
            </label>
            <QueryState isLoading={orders.isLoading} error={orders.error}>
                {orders.data?.items.length ? (
                    orders.data.items.map((order) => (
                        <article key={order.id}>
                            <h2>{order.number}</h2>
                            <p>Status: {order.status}</p>
                            <p>
                                Customer: {order.customer.name} (
                                {order.customer.email}, {order.customer.phone})
                            </p>
                            <p>
                                Shipping: {order.deliveryMethod}; payment:{" "}
                                {order.paymentMethod}
                            </p>
                            <p>
                                Items: {order.itemsCount}; total:{" "}
                                {formatPrice(order.grandTotal)}
                            </p>
                            <p>Created: {formatDate(order.createdAt)}</p>
                            <p>Change status:</p>
                            {transitions[order.status].map((next) => (
                                <button
                                    key={next}
                                    type="button"
                                    disabled={update.isPending}
                                    onClick={() =>
                                        update.mutate({
                                            id: order.id,
                                            toStatus: next,
                                        })
                                    }
                                >
                                    {next}
                                </button>
                            ))}
                        </article>
                    ))
                ) : (
                    <p>No orders found.</p>
                )}
            </QueryState>
            {notice && <p role="status">{notice}</p>}
        </>
    );
}
