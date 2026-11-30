import type { QueryExecutor } from "./users";

export interface RefreshSession {
    id: number;
    user_id: number;
    token_hash: string;
    expires_at: Date;
}

export async function insertRefreshSession(
    db: QueryExecutor,
    data: {
        userId: number;
        tokenHash: string;
        expiresAt: Date;
    },
): Promise<void> {
    await db.query(
        `
      INSERT INTO refresh_sessions (
        user_id,
        token_hash,
        expires_at
      )
      VALUES ($1, $2, $3)
    `,
        [data.userId, data.tokenHash, data.expiresAt],
    );
}

export async function findRefreshSessionByHash(
    db: QueryExecutor,
    tokenHash: string,
): Promise<RefreshSession | null> {
    const result = await db.query<RefreshSession>(
        `
      SELECT
        id,
        user_id,
        token_hash,
        expires_at
      FROM refresh_sessions
      WHERE token_hash = $1
      FOR UPDATE
    `,
        [tokenHash],
    );

    return result.rows[0] ?? null;
}

export async function deleteRefreshSessionByHash(
    db: QueryExecutor,
    tokenHash: string,
): Promise<void> {
    await db.query(
        `
      DELETE FROM refresh_sessions
      WHERE token_hash = $1
    `,
        [tokenHash],
    );
}

export async function deleteRefreshSessionsByUser(
    db: QueryExecutor,
    userId: number,
): Promise<void> {
    await db.query(
        `
      DELETE FROM refresh_sessions
      WHERE user_id = $1
    `,
        [userId],
    );
}
