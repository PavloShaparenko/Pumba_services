import app from "./app";
import env from "./config/env";

import pool from "./services/pool";

async function startServer() {
    try {
        await pool.query("SELECT 1");
        console.log("Databse connected successfully");

        app.listen(env.PORT, () => {
            console.log(`Server is running on  port ${env.PORT}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error);
        await pool.end();
        process.exit(1);
    }
}
startServer();
