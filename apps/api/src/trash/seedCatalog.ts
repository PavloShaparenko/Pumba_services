// import { readFile } from "node:fs/promises";
// import { resolve } from "node:path";
// import pool from "../services/pool";

// async function main(): Promise<void> {
//     try {
//         const seedSql = await readFile(
//             resolve("seeds", "seed_catalog.sql"),
//             "utf8",
//         );
//         await pool.query(seedSql);
//         console.info("Catalog seed completed.");
//     } finally {
//         await pool.end();
//     }
// }

// main().catch((error: unknown) => {
//     console.error("Catalog seed failed:", error);
//     process.exitCode = 1;
// });
