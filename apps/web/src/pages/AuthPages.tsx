import type { FormEvent } from "react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { getErrorMessage } from "../utils";

export function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [error, setError] = useState("");
    const [pending, setPending] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setPending(true);
        const form = new FormData(event.currentTarget);
        try {
            await login(
                String(form.get("email")),
                String(form.get("password")),
            );
            const target =
                (location.state as { from?: string } | null)?.from ||
                "/account/orders";
            navigate(target, { replace: true });
        } catch (reason) {
            setError(getErrorMessage(reason));
        } finally {
            setPending(false);
        }
    }

    return (
        <>
            <h1>Login</h1>
            <form onSubmit={submit}>
                <label>
                    Email <input name="email" type="email" required />
                </label>
                <br />
                <label>
                    Password <input name="password" type="password" required />
                </label>
                <br />
                <button disabled={pending}>
                    {pending ? "Logging in..." : "Login"}
                </button>
                {error && <p role="alert">{error}</p>}
            </form>
            <p>
                Don't have an account? <Link to="/register">Register</Link>
            </p>
        </>
    );
}

export function RegisterPage() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [pending, setPending] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setPending(true);
        const form = new FormData(event.currentTarget);
        try {
            await register({
                name: String(form.get("name")),
                email: String(form.get("email")),
                password: String(form.get("password")),
                phone: String(form.get("phone") || ""),
            });
            navigate("/account/orders", { replace: true });
        } catch (reason) {
            setError(getErrorMessage(reason));
        } finally {
            setPending(false);
        }
    }

    return (
        <>
            <h1>Register</h1>
            <form onSubmit={submit}>
                <label>
                    Name <input name="name" required maxLength={100} />
                </label>
                <br />
                <label>
                    Email{" "}
                    <input name="email" type="email" required maxLength={254} />
                </label>
                <br />
                <label>
                    Phone <input name="phone" maxLength={32} />
                </label>
                <br />
                <label>
                    Password{" "}
                    <input
                        name="password"
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                    />
                </label>
                <br />
                <button disabled={pending}>
                    {pending ? "Creating account..." : "Register"}
                </button>
                {error && <p role="alert">{error}</p>}
            </form>
        </>
    );
}
