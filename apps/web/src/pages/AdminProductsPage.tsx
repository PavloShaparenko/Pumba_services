import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Brand, Category } from "../types/api";

interface AdminProduct {
    id: number;
    name: string;
    slug: string;
    status: string;
}

interface AdminVariant {
    id: number;
    sku: string;
    isDefault: boolean;
}

export function AdminProductsPage() {
    const [createdProduct, setCreatedProduct] = useState<AdminProduct | null>(
        null,
    );
    const [variantCreated, setVariantCreated] = useState<AdminVariant | null>(
        null,
    );
    const [imageAdded, setImageAdded] = useState(false);
    const [notice, setNotice] = useState("");
    const categories = useQuery({
        queryKey: ["categories"],
        queryFn: () => api.get<{ items: Category[] }>("/categories"),
    });
    const brands = useQuery({
        queryKey: ["brands"],
        queryFn: () => api.get<{ items: Brand[] }>("/brands"),
    });

    const createProduct = useMutation({
        mutationFn: (body: unknown) =>
            api.post<{ item: AdminProduct }>("/admin/products", body),
        onSuccess: ({ item }) => {
            setCreatedProduct(item);
            setNotice(
                `Product draft created. ID: ${item.id}. Now add a variant.`,
            );
        },
        onError: (error: Error) => setNotice(error.message),
    });
    const createVariant = useMutation({
        mutationFn: ({
            productId,
            body,
        }: {
            productId: number;
            body: unknown;
        }) =>
            api.post<{ item: AdminVariant }>(
                `/admin/products/${productId}/variants`,
                body,
            ),
        onSuccess: ({ item }) => {
            setVariantCreated(item);
            setNotice(
                `Variant ${item.sku} created. You can now activate the product.`,
            );
        },
        onError: (error: Error) => setNotice(error.message),
    });
    const addImage = useMutation({
        mutationFn: ({
            productId,
            url,
            alt,
        }: {
            productId: number;
            url: string;
            alt: string;
        }) =>
            api.post<{ item: { id: number } }>(
                `/admin/products/${productId}/images`,
                { url, alt },
            ),
        onSuccess: () => {
            setImageAdded(true);
            setNotice("Image added.");
        },
        onError: (error: Error) => setNotice(error.message),
    });
    const activate = useMutation({
        mutationFn: (productId: number) =>
            api.patch<{ item: AdminProduct }>(`/admin/products/${productId}`, {
                status: "active",
            }),
        onSuccess: ({ item }) => {
            setCreatedProduct(item);
            setNotice("Product activated and is now visible in the catalog.");
        },
        onError: (error: Error) => setNotice(error.message),
    });

    function submitProduct(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        createProduct.mutate({
            name: String(form.get("name")),
            slug: String(form.get("slug")),
            categoryId: Number(form.get("categoryId")),
            brandId: form.get("brandId") ? Number(form.get("brandId")) : null,
            description: String(form.get("description") || ""),
        });
    }

    function submitVariant(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!createdProduct) return;
        const form = new FormData(event.currentTarget);
        const oldPriceRaw = String(form.get("oldPrice") || "");
        createVariant.mutate({
            productId: createdProduct.id,
            body: {
                sku: String(form.get("sku")),
                price: Number(form.get("price")),
                oldPrice: oldPriceRaw ? Number(oldPriceRaw) : null,
                stock: Number(form.get("stock")),
                isDefault: true,
            },
        });
    }

    function submitImage(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!createdProduct) return;
        const form = new FormData(event.currentTarget);
        addImage.mutate({
            productId: createdProduct.id,
            url: String(form.get("url")),
            alt: String(form.get("alt") || createdProduct.name),
        });
    }

    function reset() {
        setCreatedProduct(null);
        setVariantCreated(null);
        setImageAdded(false);
        setNotice("");
    }

    return (
        <>
            <h1>Admin: Create Product</h1>
            {!createdProduct && (
                <form onSubmit={submitProduct}>
                    <h2>1. Basic Information</h2>
                    <label>
                        Name <input name="name" required maxLength={250} />
                    </label>
                    <br />
                    <label>
                        Slug{" "}
                        <input
                            name="slug"
                            required
                            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                        />
                    </label>
                    <br />
                    <label>
                        Category{" "}
                        <select name="categoryId" required defaultValue="">
                            <option value="" disabled>
                                Select category
                            </option>
                            {categories.data?.items.map((category) => (
                                <option key={category.id} value={category.id}>
                                    {category.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <br />
                    <label>
                        Brand{" "}
                        <select name="brandId" defaultValue="">
                            <option value="">No brand</option>
                            {brands.data?.items.map((brand) => (
                                <option key={brand.id} value={brand.id}>
                                    {brand.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <br />
                    <label>
                        Description{" "}
                        <textarea name="description" maxLength={20000} />
                    </label>
                    <br />
                    <button disabled={createProduct.isPending}>
                        {createProduct.isPending
                            ? "Creating..."
                            : "Create draft"}
                    </button>
                </form>
            )}

            {createdProduct && (
                <>
                    <p>
                        Product: <strong>{createdProduct.name}</strong>, ID{" "}
                        {createdProduct.id}, status: {createdProduct.status}
                    </p>
                    {!variantCreated && (
                        <form onSubmit={submitVariant}>
                            <h2>
                                2. First Variant (will become the default
                                variant)
                            </h2>
                            <label>
                                SKU{" "}
                                <input name="sku" required maxLength={100} />
                            </label>
                            <br />
                            <label>
                                Price{" "}
                                <input
                                    name="price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    required
                                />
                            </label>
                            <br />
                            <label>
                                Old Price{" "}
                                <input
                                    name="oldPrice"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                />
                            </label>
                            <br />
                            <label>
                                Stock{" "}
                                <input
                                    name="stock"
                                    type="number"
                                    min="0"
                                    step="1"
                                    defaultValue="0"
                                />
                            </label>
                            <br />
                            <button disabled={createVariant.isPending}>
                                {createVariant.isPending
                                    ? "Creating..."
                                    : "Add variant"}
                            </button>
                        </form>
                    )}
                    {variantCreated && (
                        <>
                            <p>
                                Variant: {variantCreated.sku} (ID{" "}
                                {variantCreated.id})
                            </p>
                            {!imageAdded && (
                                <form onSubmit={submitImage}>
                                    <h2>3. Image (Optional)</h2>
                                    <label>
                                        Image URL{" "}
                                        <input name="url" type="url" required />
                                    </label>
                                    <br />
                                    <label>
                                        Alt Text <input name="alt" />
                                    </label>
                                    <br />
                                    <button disabled={addImage.isPending}>
                                        {addImage.isPending
                                            ? "Adding..."
                                            : "Add image"}
                                    </button>
                                </form>
                            )}
                            <h2>4. Publication</h2>
                            {createdProduct.status !== "active" ? (
                                <button
                                    type="button"
                                    disabled={activate.isPending}
                                    onClick={() =>
                                        activate.mutate(createdProduct.id)
                                    }
                                >
                                    {activate.isPending
                                        ? "Activating..."
                                        : "Activate product"}
                                </button>
                            ) : (
                                <p>Product is published.</p>
                            )}
                        </>
                    )}
                    <p>
                        <button type="button" onClick={reset}>
                            Create another product
                        </button>
                    </p>
                </>
            )}
            {notice && <p role="status">{notice}</p>}
            {(categories.error || brands.error) && (
                <p role="alert">
                    {categories.error?.message || brands.error?.message}
                </p>
            )}
        </>
    );
}
