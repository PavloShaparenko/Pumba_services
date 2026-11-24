import pool from "../services/pool";

interface CateryRow {
    id: number;
    name: string;
    slug: string;
    sort_order: number;
}
export async function getActiveCategories(): Promise<CateryRow[]> {
    const result = await pool.query<CateryRow>(`
        SELECT id,
        name,
        slug,
        sort_order
        FROM categories
        WHERE is_active = true
        ORDER BY sort_order, id
        `);

    return result.rows;
}
