import { Link } from "react-router-dom";
import type { ProductCard as Product } from "../types/api";
import { formatPrice } from "../utils";

export function ProductCard({ product }: { product: Product }) {
    return (
        <article>
            <Link to={`/products/${product.slug}`}>
                {product.imageUrl && (
                    <img
                        src={product.imageUrl}
                        alt={product.name}
                        width="160"
                    ></img>
                )}{" "}
                <h3>{product.name}</h3>
            </Link>

            {product.brand && <p>{product.brand.name}</p>}
            <p>{formatPrice(product.price)}</p>
            {product.oldPrice !== null && (
                <del> {formatPrice(product.oldPrice)}</del>
            )}
            <p>{product.inStock ? "available" : "not available :("}</p>
        </article>
    );
}
