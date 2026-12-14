import crypto from 'crypto';
import { query } from '../db.js';

export class PostgresRateLimitStore {
  constructor(prefix) {
    this.prefix = prefix;
    this.windowMs = 60_000;
    this.nextCleanupAt = 0;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  rateKey(key) {
    return crypto
      .createHash('sha256')
      .update(`${this.prefix}:${key}`)
      .digest('hex');
  }

  async increment(key) {
    const now = Date.now();
    const resetAt = new Date(now + this.windowMs);
    const result = await query(
      `INSERT INTO rate_limit_windows (rate_key, request_count, expires_at)
       VALUES ($1, 1, $2)
       ON CONFLICT (rate_key) DO UPDATE SET
         request_count = CASE
           WHEN rate_limit_windows.expires_at <= now() THEN 1
           ELSE rate_limit_windows.request_count + 1
         END,
         expires_at = CASE
           WHEN rate_limit_windows.expires_at <= now() THEN EXCLUDED.expires_at
           ELSE rate_limit_windows.expires_at
         END
       RETURNING request_count AS "totalHits", expires_at AS "resetTime"`,
      [this.rateKey(key), resetAt]
    );

    if (now >= this.nextCleanupAt) {
      this.nextCleanupAt = now + 60 * 60 * 1000;
      await query('DELETE FROM rate_limit_windows WHERE expires_at < now()');
    }

    return {
      totalHits: Number(result.rows[0].totalHits),
      resetTime: new Date(result.rows[0].resetTime)
    };
  }

  async decrement(key) {
    await query(
      `UPDATE rate_limit_windows
       SET request_count = GREATEST(request_count - 1, 0)
       WHERE rate_key = $1`,
      [this.rateKey(key)]
    );
  }

  async resetKey(key) {
    await query('DELETE FROM rate_limit_windows WHERE rate_key = $1', [this.rateKey(key)]);
  }
}
