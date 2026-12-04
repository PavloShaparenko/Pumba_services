export type UserRole = "customer" | "admin";

export interface User {
    id: number;
    email: string;
    name: string;
    role: UserRole;
}

export interface AuthResponse {
    user: User;
    accessToken: string;
}

export interface Category {
    id: number;
    name: string;
    slug: string;
    sort_order: number;
}

export interface Brand {
    id: number;
    name: string;
    slug: string;
}

export interface ProductCard {
    id: number;
    slug: string;
    name: string;
    brand: Brand | null;
    categorySlug: string;
    imageUrl: string | null;
    price: number;
    oldPrice: number | null;
    inStock: boolean;
}

export interface ProductListResponse {
    items: ProductCard[];
    page: number;
    pageSize: number;
    total: number;
}

export interface AttributeValue {
    slug: string;
    name: string;
    value: string;
    optionSlug: string | null;
}

export interface ProductVariant {
    id: number;
    sku: string;
    price: number;
    oldPrice: number | null;
    stock: number;
    isDefault: boolean;
    imageUrl: string | null;
    attributes: AttributeValue[];
}

export interface ProductDetail {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    brand: Brand | null;
    categorySlug: string;
    images: Array<{
        id: number;
        url: string;
        alt: string | null;
        variantId: number | null;
    }>;
    variants: ProductVariant[];
    attributes: AttributeValue[];
}

export interface CartItem {
    id: number;
    variantId: number;
    productName: string;
    slug: string;
    sku: string;
    price: number;
    qty: number;
    stock: number;
    imageUrl: string | null;
}

export interface CartResponse {
    items: CartItem[];
}

export type OrderStatus =
    | "new"
    | "confirmed"
    | "assembling"
    | "ready"
    | "shipped"
    | "done"
    | "cancelled";

export interface CustomerOrder {
    id: number;
    number: string;
    status: OrderStatus;
    grandTotal: number;
    itemsCount: number;
    createdAt: string;
}

export interface AdminOrder extends CustomerOrder {
    customer: { name: string; email: string; phone: string };
    deliveryMethod: "pickup" | "courier" | "nova_poshta";
    paymentMethod: "cod";
}

export interface CategoryAttribute {
    slug: string;
    name: string;
    isVariant: boolean;
    options: Array<{ slug: string; name: string }>;
}
