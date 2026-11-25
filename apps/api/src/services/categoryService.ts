import { getActiveCategories } from "../db/categories";

import type { Category } from "../db/categories";

export async function listCategories(): Promise<Category[]> {
    const categories = await getActiveCategories();

    return categories;
}
