import "dotenv/config";

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { Pool } from "pg";

async function main(): Promise<void> {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
        throw new Error("DATABASE_URL is required to seed the catalog");
    }

    const pool = new Pool({ connectionString: databaseUrl });

    try {
        const seedSql = await readFile(
            resolve("seeds", "seed_catalog.sql"),
            "utf8",
        );

        await pool.query(seedSql);
        console.info("Catalog seed completed.");
    } finally {
        await pool.end();
    }
}

void main().catch((error: unknown) => {
    console.error("Catalog seed failed:", error);
    process.exitCode = 1;
});
