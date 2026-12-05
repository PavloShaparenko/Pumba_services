import { useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Brand, Category, ProductListResponse } from "../types/api";
import { QueryState } from "../components/QueryState";
import { ProductCard } from "../components/ProductCard";

export function CatalogPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const queryString = useMemo(() => {
        const params = new URLSearchParams(searchParams);
        if (!params.has("page")) params.set("page", "1");
        if (!params.has("pageSize")) params.set("pageSize", "20");
        if (!params.has("sort")) params.set("sort", "new");
        return params.toString();
    }, [searchParams]);
    const [category, setCategory] = useState(
        searchParams.get("category") ?? "",
    );
    const [brand, setBrand] = useState(searchParams.get("brand") ?? "");
    const [minPrice, setMinPrice] = useState(
        searchParams.get("minPrice") ?? "",
    );
    const [maxPrice, setMaxPrice] = useState(
        searchParams.get("maxPrice") ?? "",
    );
    const [inStock, setInStock] = useState(searchParams.get("inStock") ?? "");
    const [sort, setSort] = useState(searchParams.get("sort") ?? "new");

    const products = useQuery({
        queryKey: ["products", queryString],
        queryFn: () => api.get<ProductListResponse>(`/products?${queryString}`),
    });
    const categories = useQuery({
        queryKey: ["categories"],
        queryFn: () => api.get<{ items: Category[] }>("/categories"),
    });
    const brands = useQuery({
        queryKey: ["brands"],
        queryFn: () => api.get<{ items: Brand[] }>("/brands"),
    });

    function applyFilters(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const next = new URLSearchParams();
        if (category) next.set("category", category);
        if (brand) next.set("brand", brand);
        if (minPrice) next.set("minPrice", minPrice);
        if (maxPrice) next.set("maxPrice", maxPrice);
        if (inStock) next.set("inStock", inStock);
        next.set("sort", sort);
        next.set("page", "1");
        next.set("pageSize", "20");
        setSearchParams(next);
    }

    function changePage(page: number) {
        const next = new URLSearchParams(searchParams);
        next.set("page", String(page));
        setSearchParams(next);
    }

    const currentPage = Number(searchParams.get("page") || 1);
    const pageSize = products.data?.pageSize ?? 20;
    const totalPages = Math.max(
        1,
        Math.ceil((products.data?.total ?? 0) / pageSize),
    );

    return (
        <>
            <h1>Catalog</h1>
            <form onSubmit={applyFilters}>
                <label>
                    category{" "}
                    <select
                        value={category}
                        onChange={(event) => setCategory(event.target.value)}
                    >
                        <option value="">All categories</option>
                        {categories.data?.items.map((item) => (
                            <option key={item.id} value={item.slug}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </label>{" "}
                <label>
                    Brand{" "}
                    <select
                        value={brand}
                        onChange={(event) => setBrand(event.target.value)}
                    >
                        <option value="">All brands</option>
                        {brands.data?.items.map((item) => (
                            <option key={item.id} value={item.slug}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </label>{" "}
                <label>
                    Price from{" "}
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={minPrice}
                        onChange={(event) => setMinPrice(event.target.value)}
                    />
                </label>{" "}
                <label>
                    Price to{" "}
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={maxPrice}
                        onChange={(event) => setMaxPrice(event.target.value)}
                    />
                </label>{" "}
                <label>
                    availability{" "}
                    <select
                        value={inStock}
                        onChange={(event) => setInStock(event.target.value)}
                    >
                        <option value="">All</option>
                        <option value="1">Available</option>
                        <option value="0">Not available</option>
                    </select>
                </label>{" "}
                <label>
                    Sort{" "}
                    <select
                        value={sort}
                        onChange={(event) => setSort(event.target.value)}
                    >
                        <option value="new">Newest first</option>
                        <option value="price_asc">Cheapest first </option>
                        <option value="price_desc">Expensive first</option>
                    </select>
                </label>{" "}
                <button type="submit">Use</button>
            </form>
            <QueryState isLoading={products.isLoading} error={products.error}>
                <p>Found: {products.data?.total ?? 0}</p>
                <section>
                    {products.data?.items.map((product) => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </section>
                {products.data?.items.length === 0 && (
                    <p>Products not found :(</p>
                )}
                <p>
                    <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => changePage(currentPage - 1)}
                    >
                        Back
                    </button>{" "}
                    Page {currentPage} of {totalPages}{" "}
                    <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => changePage(currentPage + 1)}
                    >
                        Next
                    </button>
                </p>
            </QueryState>
        </>
    );
}
