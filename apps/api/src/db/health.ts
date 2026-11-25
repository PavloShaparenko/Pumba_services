import pool from "../services/pool";

export async function checkDatabase(): Promise<void> {
    await pool.query("SELECT 1");
}
