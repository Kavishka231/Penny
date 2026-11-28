import { pool } from '../db.js';

export async function listDueRecurring(userId = null, limit = 100) {
  const params = [];
  const userFilter = userId ? ' AND user_id = $1' : '';
  if (userId) params.push(userId);
  params.push(limit);

  return pool.query(
    `SELECT id
     FROM recurring_transactions
     WHERE is_active = true
       AND next_run_date <= CURRENT_DATE${userFilter}
       ORDER BY next_run_date, id
       LIMIT $${params.length}`,
    params
  );
}

export async function getRecurringForUpdate(client, id) {
  const result = await client.query(
    `SELECT *
     FROM recurring_transactions
     WHERE id = $1
     FOR UPDATE`,
    [id]
  );
  return result.rows[0] || null;
}

export async function categoryBelongsToUser(client, categoryId, userId) {
  if (!categoryId) return true;
  const result = await client.query(
    'SELECT 1 FROM categories WHERE id = $1 AND user_id = $2',
    [categoryId, userId]
  );
  return result.rowCount > 0;
}

export async function createRecurringTransaction(client, recurring, runDate) {
  const result = await client.query(
    `INSERT INTO transactions
       (user_id, category_id, type, merchant, amount, transaction_date, notes, source,
        recurring_transaction_id, recurring_run_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'recurring', $8, $9)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [
      recurring.user_id,
      recurring.category_id,
      recurring.type,
      recurring.description,
      recurring.amount,
      runDate,
      null,
      recurring.id,
      runDate
    ]
  );
  return result.rowCount > 0;
}

export async function advanceRecurring(client, id, nextRunDate, isActive) {
  await client.query(
    `UPDATE recurring_transactions
     SET next_run_date = $2,
         is_active = $3
     WHERE id = $1`,
    [id, nextRunDate, isActive]
  );
}

export async function updateWorkerHeartbeat(values) {
  await pool.query(
    `INSERT INTO worker_heartbeats
       (worker_name, last_started_at, last_success_at, last_error_at,
        last_processed_count, last_error, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (worker_name) DO UPDATE SET
       last_started_at = EXCLUDED.last_started_at,
       last_success_at = COALESCE(EXCLUDED.last_success_at, worker_heartbeats.last_success_at),
       last_error_at = COALESCE(EXCLUDED.last_error_at, worker_heartbeats.last_error_at),
       last_processed_count = CASE
         WHEN EXCLUDED.last_success_at IS NOT NULL THEN EXCLUDED.last_processed_count
         ELSE worker_heartbeats.last_processed_count
       END,
       last_error = CASE
         WHEN EXCLUDED.last_success_at IS NOT NULL THEN NULL
         WHEN EXCLUDED.last_error IS NOT NULL THEN EXCLUDED.last_error
         ELSE worker_heartbeats.last_error
       END,
       updated_at = now()`,
    [
      values.workerName,
      values.startedAt,
      values.successAt || null,
      values.errorAt || null,
      values.processedCount || 0,
      values.error || null
    ]
  );
}
