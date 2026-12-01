import 'dotenv/config';
import { runMigrations } from '../migrate.js';
import { validateProductionConfig } from '../config.js';
import { pool } from '../db.js';
import { processDueRecurring } from '../services/recurringService.js';
import { updateWorkerHeartbeat } from '../repositories/recurringRepository.js';

const workerName = process.env.WORKER_NAME || 'recurring-transactions';
const intervalMs = Math.max(
  10_000,
  Number(process.env.RECURRING_WORKER_INTERVAL_MS || 60_000)
);

let stopping = false;
let activeRun;
let timer;

async function runOnce() {
  const startedAt = new Date();
  try {
    await updateWorkerHeartbeat({ workerName, startedAt });
    let result;
    let lastError;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        result = await processDueRecurring();
        break;
      } catch (error) {
        lastError = error;
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
      }
    }
    if (!result) throw lastError;
    const successAt = new Date();
    await updateWorkerHeartbeat({
      workerName,
      startedAt,
      successAt,
      processedCount: result.createdCount
    });
    console.log(JSON.stringify({
      event: 'recurring_worker_run',
      createdCount: result.createdCount,
      errorCount: result.errors.length
    }));
    for (const error of result.errors) {
      console.error(JSON.stringify({ event: 'recurring_worker_item_error', ...error }));
    }
  } catch (error) {
    await updateWorkerHeartbeat({
      workerName,
      startedAt,
      errorAt: new Date(),
      error: error.message
    }).catch((heartbeatError) => {
      console.error(JSON.stringify({ event: 'recurring_worker_heartbeat_error', error: heartbeatError.message }));
    });
    console.error(JSON.stringify({ event: 'recurring_worker_error', error: error.message }));
  }
}

function scheduleRun() {
  if (activeRun) return activeRun;
  activeRun = runOnce().finally(() => {
    activeRun = undefined;
  });
  return activeRun;
}

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  clearInterval(timer);
  console.log(`${signal} received; recurring worker shutting down`);
  await activeRun;
  await pool.end();
  process.exit(0);
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));

validateProductionConfig();
await runMigrations();
await scheduleRun();
timer = setInterval(() => {
  if (!stopping) void scheduleRun();
}, intervalMs);
