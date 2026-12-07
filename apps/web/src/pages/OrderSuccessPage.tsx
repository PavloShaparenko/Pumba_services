import { Link, useSearchParams } from "react-router-dom";

export function OrderSuccessPage() {
    const [params] = useSearchParams();
    return (
        <>
            <h1>Order placed</h1>
            <p>
                Order number: <strong>{params.get("number") || "—"}</strong>
            </p>
            <p>
                Save your order number. Guest orders are not displayed in your
                account.
            </p>
            <Link to="/catalog">Back to catalog</Link>
        </>
    );
}
