export function workerHeartbeatHealth(heartbeat, options = {}) {
  const maxAgeMs = Number(options.maxAgeMs ?? process.env.WORKER_HEARTBEAT_MAX_AGE_MS ?? 180_000);
  const now = options.now ? new Date(options.now) : new Date();

  if (!heartbeat) {
    return { status: 'missing', max_age_ms: maxAgeMs };
  }

  const updatedAt = new Date(heartbeat.updated_at);
  const ageMs = now.getTime() - updatedAt.getTime();
  const stale = !Number.isFinite(ageMs) || ageMs > maxAgeMs;

  return {
    ...heartbeat,
    status: stale ? 'stale' : 'ready',
    age_ms: Number.isFinite(ageMs) ? Math.max(ageMs, 0) : null,
    max_age_ms: maxAgeMs
  };
}
