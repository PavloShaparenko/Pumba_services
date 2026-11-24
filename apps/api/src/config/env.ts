import "dotenv/config";

const readReqquired = (name: string) => {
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

const corsUrl = new URL(corsOriginValue);

if (
    !["http:", "https:"].includes(corsUrl.protocol) ||
    corsUrl.pathname !== "/" ||
    corsUrl.search ||
    corsUrl.hash
) {
    throw new Error("CORS_ORIGIN must be a valid origin");
}

const env = {
    PORT: Number(process.env.PORT) || 3000,

    NODE_ENV: NodeEnv as "development" | "production" | "test",
    CORS_ORIGIN: corsUrl.origin,

    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: readPort("DB_PORT", 5432),
    DB_NAME: readReqquired("DB_NAME"),
    DB_USER: readReqquired("DB_USER"),
    DB_PASSWORD: readReqquired("DB_PASSWORD"),
};

if (!env.DB_NAME || !env.DB_USER || !env.DB_PASSWORD) {
    throw new Error("Database environment variables are missing");
}

export default env;
