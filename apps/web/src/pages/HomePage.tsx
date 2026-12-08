import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Category, ProductListResponse } from "../types/api";
import { QueryState } from "../components/QueryState";
import { ProductCard } from "../components/ProductCard";

export function HomePage() {
    const categories = useQuery({
        queryKey: ["categories"],
        queryFn: () => api.get<{ items: Category[] }>("/categories"),
    });
    const products = useQuery({
        //useQuery is a hook that allows to fetch data from the API and cache it
        queryKey: ["home-products"],
        queryFn: () =>
            api.get<ProductListResponse>(
                "/products?page=1&pageSize=8&sort=new",
            ),
    });

    return (
        <>
            <h1>Electronics Online Store</h1>
            <h2>Categories</h2>
            <QueryState //querystate can automatically handle loading and error states
                isLoading={categories.isLoading}
                error={categories.error}
            >
                <ul>
                    {categories.data?.items.map((category) => (
                        <li key={category.id}>
                            <Link to={`/catalog?category=${category.slug}`}>
                                {category.name}
                            </Link>
                        </li>
                    ))}
                </ul>
            </QueryState>
            <h2>New Arrivals</h2>
            <QueryState isLoading={products.isLoading} error={products.error}>
                <section>
                    {products.data?.items.map((product) => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </section>
            </QueryState>
        </>
    );
}
