import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { api } from "../api/client";
import type { CartResponse, ProductDetail } from "../types/api";
import { QueryState } from "../components/QueryState";
import { formatPrice } from "../utils";

export function ProductPage() {
    const { slug = "" } = useParams();
    const queryClient = useQueryClient();
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [message, setMessage] = useState("");
    const product = useQuery({
        queryKey: ["product", slug],
        queryFn: () =>
            api.get<{ item: ProductDetail }>(
                `/products/${encodeURIComponent(slug)}`,
            ),
    });
    const addToCart = useMutation({
        mutationFn: (variantId: number) =>
            api.post<CartResponse>("/cart/items", { variantId, qty: 1 }),
        onSuccess: async () => {
            setMessage("Item added to cart");
            await queryClient.invalidateQueries({ queryKey: ["cart"] });
        },
        onError: (error: Error) => setMessage(error.message),
    });

    const item = product.data?.item;
    const selectedVariant =
        item?.variants.find((variant) => variant.id === selectedId) ??
        item?.variants.find((variant) => variant.isDefault) ??
        item?.variants[0];
    const imageUrl = selectedVariant?.imageUrl ?? item?.images[0]?.url;
    const image = item?.images.find(
        (productImage) => productImage.url === imageUrl,
    );

    return (
        <QueryState isLoading={product.isLoading} error={product.error}>
            {item && (
                <>
                    <h1>{item.name}</h1>
                    {item.brand && <p>Brand: {item.brand.name}</p>}
                    <p>Category: {item.categorySlug}</p>
                    {imageUrl && (
                        <img
                            src={imageUrl}
                            alt={image?.alt || item.name}
                            width="320"
                        />
                    )}
                    <p>{item.description}</p>
                    <h2>Specifications</h2>
                    <ul>
                        {item.attributes.map((attribute) => (
                            <li key={attribute.slug}>
                                {attribute.name}: {attribute.value}
                            </li>
                        ))}
                    </ul>
                    <h2>Variant</h2>
                    <select
                        value={selectedVariant?.id ?? ""}
                        onChange={(event) =>
                            setSelectedId(Number(event.target.value))
                        }
                    >
                        {item.variants.map((variant) => (
                            <option key={variant.id} value={variant.id}>
                                {variant.sku} — {formatPrice(variant.price)} —{" "}
                                {variant.stock > 0
                                    ? `${variant.stock} in stock`
                                    : "out of stock"}
                            </option>
                        ))}
                    </select>
                    {selectedVariant && (
                        <>
                            <p>Price: {formatPrice(selectedVariant.price)}</p>
                            <ul>
                                {selectedVariant.attributes.map((attribute) => (
                                    <li key={attribute.slug}>
                                        {attribute.name}: {attribute.value}
                                    </li>
                                ))}
                            </ul>
                            <button
                                type="button"
                                disabled={
                                    selectedVariant.stock <= 0 ||
                                    addToCart.isPending
                                }
                                onClick={() =>
                                    addToCart.mutate(selectedVariant.id)
                                }
                            >
                                {addToCart.isPending
                                    ? "Adding..."
                                    : "Add to cart"}
                            </button>
                        </>
                    )}
                    {message && <p role="status">{message}</p>}
                </>
            )}
        </QueryState>
    );
}
