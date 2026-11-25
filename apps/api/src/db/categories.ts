import pool from "../services/pool";

export interface Category {
    id: number;
    name: string;
    slug: string;
    sort_order: number;
}
export async function getActiveCategories(): Promise<Category[]> {
    const result = await pool.query<Category>(`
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
