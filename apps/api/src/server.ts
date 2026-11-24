import env from "./config/env";

import pool from "./services/pool";

import { createHttpServer } from "./http/server";

async function startServer(): Promise<void> {
    try {
        // Проверяем PostgreSQL
        await pool.query("SELECT 1");

        console.log("PostgreSQL connected successfully");

        // Создаём HTTP-сервер
        const server = createHttpServer();

        // Обработка ошибок HTTP-сервера
        server.on("error", (error) => {
            console.error("HTTP server error:", error);

            process.exitCode = 1;

            void pool.end().catch((dbError) => {
                console.error("Error closing PostgreSQL pool:", dbError);
            });
        });

        // Graceful shutdown
        let shuttingDown = false;

        const shutdown = (signal: string) => {
            if (shuttingDown) {
                return;
            }

            shuttingDown = true;

            console.log(`${signal} received. Closing server...`);

            server.close((error) => {
                if (error) {
                    console.error("HTTP server shutdown error:", error);
                    process.exitCode = 1;
                }

                void pool
                    .end()
                    .then(() => {
                        console.log("PostgreSQL pool closed");
                    })
                    .catch((dbError) => {
                        console.error(
                            "Error closing PostgreSQL pool:",
                            dbError,
                        );
                        process.exitCode = 1;
                    });
            });
        };

        process.once("SIGINT", () => shutdown("SIGINT"));
        process.once("SIGTERM", () => shutdown("SIGTERM"));

        // Запускаем сервер
        server.listen(env.PORT, () => {
            console.log(`Server running on port ${env.PORT}`);
        });
    } catch (error) {
        console.error("Application startup failed:", error);

        try {
            await pool.end();
        } catch (dbError) {
            console.error("Error closing PostgreSQL pool:", dbError);
        }

        process.exitCode = 1;
    }
}

void startServer();
