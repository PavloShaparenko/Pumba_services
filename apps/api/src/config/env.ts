import "dotenv/config";

const env = {
    PORT: Number(process.env.PORT) || 3000,

    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: Number(process.env.DB_PORT) || 5432,
    DB_NAME: process.env.DB_NAME,
    DB_USER: process.env.DB_USER,
    DB_PASSWORD: process.env.DB_PASSWORD,

    NODE_ENV: process.env.NODE_ENV || "development",

    CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:5173",
};

if (!env.DB_NAME || !env.DB_USER || !env.DB_PASSWORD) {
    throw new Error("Database environment variables are missing");
}

export default env;
