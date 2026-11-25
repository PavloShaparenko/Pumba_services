import { listCategories } from "../../services/categoryService";
import type { RouteHandler } from "../types";

export const categoriesHandler: RouteHandler = async () => {
    const categories = await listCategories();

    return {
        statusCode: 200,
        body: {
            items: categories,
        },
    };
};
