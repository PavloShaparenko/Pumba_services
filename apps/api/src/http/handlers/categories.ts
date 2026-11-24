import { getActiveCategories } from "../../db/categories";
import type { RouteHandler } from "../types";

export const categoriesHandler: RouteHandler = async () => {
    const categories = await getActiveCategories();

    return {
        statusCode: 200,
        body: categories,
    };
};
