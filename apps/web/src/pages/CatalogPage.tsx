import { useEffect, useMemo, useState, type FormEvent } from "react";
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

    useEffect(() => {
        setCategory(searchParams.get("category") ?? "");
        setBrand(searchParams.get("brand") ?? "");
        setMinPrice(searchParams.get("minPrice") ?? "");
        setMaxPrice(searchParams.get("maxPrice") ?? "");
        setInStock(searchParams.get("inStock") ?? "");
        setSort(searchParams.get("sort") ?? "new");
    }, [searchParams]);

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
                    Category{" "}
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
                    Min price{" "}
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={minPrice}
                        onChange={(event) => setMinPrice(event.target.value)}
                    />
                </label>{" "}
                <label>
                    Max price{" "}
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={maxPrice}
                        onChange={(event) => setMaxPrice(event.target.value)}
                    />
                </label>{" "}
                <label>
                    Stock{" "}
                    <select
                        value={inStock}
                        onChange={(event) => setInStock(event.target.value)}
                    >
                        <option value="">Any</option>
                        <option value="1">In stock</option>
                        <option value="0">Out of stock</option>
                    </select>
                </label>{" "}
                <label>
                    Sort by{" "}
                    <select
                        value={sort}
                        onChange={(event) => setSort(event.target.value)}
                    >
                        <option value="new">Newest first</option>
                        <option value="price_asc">Price: Low to high</option>
                        <option value="price_desc">Price: High to low</option>
                    </select>
                </label>{" "}
                <button type="submit">Apply</button>
            </form>
            <QueryState isLoading={products.isLoading} error={products.error}>
                <p>Found: {products.data?.total ?? 0}</p>
                <section>
                    {products.data?.items.map((product) => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </section>
                {products.data?.items.length === 0 && <p>No products found.</p>}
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
