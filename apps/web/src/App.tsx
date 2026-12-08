import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAdmin, RequireAuth } from "./components/RouteGuards";
import { HomePage } from "./pages/HomePage";
import { CatalogPage } from "./pages/CatalogPage";
import { SearchPage } from "./pages/SearchPage";
import { ProductPage } from "./pages/ProductPage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import {
    AccountOrdersPage,
    AccountOrderDetailPage,
} from "./pages/AccountOrdersPage";
import { OrderSuccessPage } from "./pages/OrderSuccessPage";
import { AdminProductsPage } from "./pages/AdminProductsPage";
import { AdminOrdersPage } from "./pages/AdminOrdersPage";

export function App() {
    return (
        <Routes>
            <Route element={<Layout />}>
                //layout - wrapper component for all routes. it contains header,
                footer and main content.
                <Route index element={<HomePage />} />
                // index - default route
                <Route path="catalog" element={<CatalogPage />} />
                //path - search for the route. element - component to render
                when the route is matched.
                <Route path="search" element={<SearchPage />} />
                <Route path="products/:slug" element={<ProductPage />} />
                <Route path="cart" element={<CartPage />} />
                <Route path="checkout" element={<CheckoutPage />} />
                <Route path="order-success" element={<OrderSuccessPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="register" element={<RegisterPage />} />
                <Route
                    path="account/orders"
                    element={
                        <RequireAuth>
                            <AccountOrdersPage />
                        </RequireAuth>
                    }
                />
                <Route
                    path="account/orders/:id"
                    element={
                        <RequireAuth>
                            <AccountOrderDetailPage />
                        </RequireAuth>
                    }
                />
                <Route
                    path="admin/products"
                    element={
                        <RequireAdmin>
                            <AdminProductsPage />
                        </RequireAdmin>
                    }
                />
                <Route
                    path="admin/orders"
                    element={
                        <RequireAdmin>
                            <AdminOrdersPage />
                        </RequireAdmin>
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
                // * - other routes . replace - deleting the previous not real
                route.
            </Route>
        </Routes>
    );
}
