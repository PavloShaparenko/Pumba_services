import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { HomePage } from "./pages/HomePage";

export function App() {
    return (
        <Routes>
            <Route element={<Layout />}>
                <Route index element={<HomePage />} />
                <Route
                    index
                    element={
                        <section>
                            <h1>Electro Shop</h1>
                            <p>Welcome to the Electro Shop.</p>
                        </section>
                    }
                />
            </Route>
        </Routes>
    );
}
