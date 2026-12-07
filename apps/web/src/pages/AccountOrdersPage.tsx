import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { CustomerOrder } from "../types/api";
import { QueryState } from "../components/QueryState";
import { formatDate, formatPrice } from "../utils";

interface OrderDetail {
    id: number;
    number: string;
    status: string;
    customer: { name: string; email: string; phone: string };
    deliveryMethod: string;
    deliveryPayload: Record<string, string>;
    paymentMethod: string;
    comment: string | null;
    itemsTotal: number;
    deliveryTotal: number;
    grandTotal: number;
    createdAt: string;
    updatedAt: string;
    items: Array<{
        id: number;
        variantId: number | null;
        productName: string;
        sku: string;
        price: number;
        qty: number;
        lineTotal: number;
    }>;
}

export function AccountOrdersPage() {
    const orders = useQuery({
        queryKey: ["my-orders"],
        queryFn: () => api.get<{ items: CustomerOrder[] }>("/orders"),
    });
    return (
        <>
            <h1>My Orders</h1>
            <QueryState isLoading={orders.isLoading} error={orders.error}>
                {orders.data?.items.length ? (
                    <ul>
                        {orders.data.items.map((order) => (
                            <li key={order.id}>
                                <Link to={`/account/orders/${order.id}`}>
                                    {order.number}
                                </Link>{" "}
                                — {order.status} —{" "}
                                {formatPrice(order.grandTotal)} —{" "}
                                {order.itemsCount} item(s) —{" "}
                                {formatDate(order.createdAt)}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p>You don't have any orders yet.</p>
                )}
            </QueryState>
        </>
    );
}

export function AccountOrderDetailPage() {
    const { id = "" } = useParams();
    const order = useQuery({
        queryKey: ["my-order", id],
        queryFn: () =>
            api.get<OrderDetail>(`/orders/${encodeURIComponent(id)}`),
    });
    return (
        <>
            <p>
                <Link to="/account/orders">← Back to orders</Link>
            </p>
            <QueryState isLoading={order.isLoading} error={order.error}>
                {order.data && (
                    <>
                        <h1>Order {order.data.number}</h1>
                        <p>Status: {order.data.status}</p>
                        <p>Created: {formatDate(order.data.createdAt)}</p>
                        <h2>Items</h2>
                        <ul>
                            {order.data.items.map((item) => (
                                <li key={item.id}>
                                    {item.productName} ({item.sku}) × {item.qty}{" "}
                                    — {formatPrice(item.lineTotal)}
                                </li>
                            ))}
                        </ul>
                        <p>Products: {formatPrice(order.data.itemsTotal)}</p>
                        <p>Shipping: {formatPrice(order.data.deliveryTotal)}</p>
                        <h2>Total: {formatPrice(order.data.grandTotal)}</h2>
                        <h2>Shipping</h2>
                        <p>Method: {order.data.deliveryMethod}</p>
                        <pre>
                            {JSON.stringify(
                                order.data.deliveryPayload,
                                null,
                                2,
                            )}
                        </pre>
                    </>
                )}
            </QueryState>
        </>
    );
}
