import "dotenv/config";

const readRequired = (name: string) => {
    const value = process.env[name];

    if (!value || value.trim() === "") {
        throw new Error(`Environment variable ${name} is required`);
    }

    return value.trim();
};

const readPort = (name: string, fallback: number): number => {
    const value = process.env[name];
    if (!value) {
        return fallback;
    }
    const port = Number(value);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error(`${name} must be a valid port`);
    }

    return port;
};

const NodeEnv = process.env.NODE_ENV ?? "development";

if (!["development", "production", "test"].includes(NodeEnv)) {
    throw new Error("invalid NODE_ENV");
}
const corsOriginValue = process.env.CORS_ORIGIN ?? "http://localhost:5173";

const corsUrl = new URL(corsOriginValue); //checks clean orrigin with in the end or with / in the end. and also checks if it is valid url or not.

if (
    !["http:", "https:"].includes(corsUrl.protocol) ||
    corsUrl.pathname !== "/" ||
    corsUrl.search ||
    corsUrl.hash
) {
    throw new Error("CORS_ORIGIN must be a valid origin");
}

const cookieSecureValue = process.env.COOKIE_SECURE ?? "false";

if (!["true", "false"].includes(cookieSecureValue)) {
    throw new Error("COOKIE_SECURE must be 'true' or 'false'");
}

const cookieSecure = cookieSecureValue === "true";

if (NodeEnv === "production" && !cookieSecure) {
    throw new Error("COOKIE_SECURE must be 'true' in production");
}

const jwtAccessTtl = process.env.JWT_ACCESS_TTL ?? "15m";

if (!/^\d+[smhd]$/.test(jwtAccessTtl)) {
    throw new Error(
        "JWT_ACCESS_TTL must be a valid duration (e.g., '15m', '1h')",
    );
}

const refreshTtlDays = Number(process.env.REFRESH_TTL_DAYS ?? 14);

if (
    !Number.isInteger(refreshTtlDays) ||
    refreshTtlDays < 7 ||
    refreshTtlDays > 30
) {
    throw new Error("REFRESH_TTL_DAYS must be an integer between 7 and 30");
}

const jwtAccessSecret = readRequired("JWT_ACCESS_SECRET");

if (jwtAccessSecret.length < 32) {
    throw new Error("JWT_ACCESS_SECRET must be at least 32 characters");
}

const env = {
    PORT: Number(process.env.PORT) || 3000,

    NODE_ENV: NodeEnv as "development" | "production" | "test",
    CORS_ORIGIN: corsUrl.origin,

    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: readPort("DB_PORT", 5432),
    DB_NAME: readRequired("DB_NAME"),
    DB_USER: readRequired("DB_USER"),
    DB_PASSWORD: readRequired("DB_PASSWORD"),

    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_ACCESS_TTL: jwtAccessTtl,
    REFRESH_TTL_DAYS: refreshTtlDays,
    COOKIE_SECURE: cookieSecure,
};

if (!env.DB_NAME || !env.DB_USER || !env.DB_PASSWORD) {
    throw new Error("Database environment variables are missing");
}

export default env;
