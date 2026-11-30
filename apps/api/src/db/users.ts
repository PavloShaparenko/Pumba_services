import type { QueryResult, QueryResultRow } from "pg";

export interface QueryExecutor {
    query<R extends QueryResultRow = any>(
        queryText: string,
        values?: any[],
    ): Promise<QueryResult<R>>;
}

export type UserRole = "customer" | "admin";

export interface UserRecord {
    id: number;
    email: string;
    name: string;
    phone: string | null;
    role: UserRole;
    is_active: boolean;
}

export interface UserWithPassword extends UserRecord {
    password_hash: string;
}

export interface PublicUser {
    id: number;
    email: string;
    name: string;
    role: UserRole;
}

export async function createUser(
    db: QueryExecutor,
    data: {
        email: string;
        passwordHash: string;
        name: string;
        phone: string | null;
    },
): Promise<UserRecord> {
    const result = await db.query<UserRecord>(
        `
      INSERT INTO users (
        email,
        password_hash,
        name,
        phone
      )
      VALUES ($1, $2, $3, $4)
      RETURNING
        id,
        email,
        name,
        phone,
        role,
        is_active
    `,
        [data.email, data.passwordHash, data.name, data.phone],
    );

    return result.rows[0];
}

export async function findUserByEmail(
    db: QueryExecutor,
    email: string,
): Promise<UserWithPassword | null> {
    const result = await db.query<UserWithPassword>(
        `
      SELECT
        id,
        email,
        password_hash,
        name,
        phone,
        role,
        is_active
      FROM users
      WHERE email = $1
      LIMIT 1
    `,
        [email],
    );

    return result.rows[0] ?? null;
}

export async function findUserById(
    db: QueryExecutor,
    id: number,
): Promise<UserRecord | null> {
    const result = await db.query<UserRecord>(
        `
      SELECT
        id,
        email,
        name,
        phone,
        role,
        is_active
      FROM users
      WHERE id = $1
      LIMIT 1
    `,
        [id],
    );

    return result.rows[0] ?? null;
}
