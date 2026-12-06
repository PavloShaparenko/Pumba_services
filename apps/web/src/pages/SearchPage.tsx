import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { ProductListResponse } from "../types/api";
import { QueryState } from "../components/QueryState";
import { ProductCard } from "../components/ProductCard";

export function SearchPage() {
    const [params] = useSearchParams();
    const q = params.get("q")?.trim() ?? "";
    const query = new URLSearchParams({
        q,
        page: "1",
        pageSize: "20",
        sort: "new",
    }).toString();
    const result = useQuery({
        queryKey: ["search", query],
        enabled: q.length > 0,
        queryFn: () => api.get<ProductListResponse>(`/search?${query}`),
    });

    return (
        <>
            <h1>Search: {q}</h1>
            {!q && <p>Please enter a search query.</p>}
            {q && (
                <QueryState isLoading={result.isLoading} error={result.error}>
                    <p>Found: {result.data?.total ?? 0}</p>
                    <section>
                        {result.data?.items.map((item) => (
                            <ProductCard key={item.id} product={item} />
                        ))}
                    </section>
                    {result.data?.items.length === 0 && (
                        <p>No results found.</p>
                    )}
                </QueryState>
            )}
        </>
    );
}
