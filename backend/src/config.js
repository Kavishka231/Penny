const unsafeJwtSecrets = new Set([
  'change-me-in-production',
  'generate-a-unique-random-secret-of-at-least-32-characters',
  'replace-with-a-long-random-secret',
  'secret'
]);

function enabled(value) {
  return ['1', 'true', 'yes'].includes(String(value || '').toLowerCase());
}

function validInteger(value, minimum) {
  if (value === undefined || value === '') return true;
  return /^\d+$/.test(value) && Number(value) >= minimum;
}

export function allowedOrigins() {
  return String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function validateProductionConfig() {
  if (process.env.NODE_ENV !== 'production') return;

  const errors = [];
  const secret = process.env.JWT_SECRET || '';
  if (secret.length < 32 || unsafeJwtSecrets.has(secret)) {
    errors.push('JWT_SECRET must be a unique secret of at least 32 characters');
  }
  if (!process.env.DATABASE_URL && !(process.env.PGHOST && process.env.PGUSER && process.env.PGPASSWORD)) {
    errors.push('DATABASE_URL or PGHOST/PGUSER/PGPASSWORD must be configured');
  }
  if (process.env.DATABASE_URL) {
    if (!enabled(process.env.DATABASE_SSL)) {
      errors.push('DATABASE_SSL must be true when DATABASE_URL is configured in production');
    }
    if (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'false') {
      errors.push('DATABASE_SSL_REJECT_UNAUTHORIZED must not be false in production');
    }
    if (!process.env.DATABASE_SSL_CA_FILE) {
      errors.push('DATABASE_SSL_CA_FILE must reference a trusted CA bundle when DATABASE_URL is configured');
    }
  }
  const poolSettings = [
    ['DATABASE_POOL_MAX', 1],
    ['DATABASE_POOL_MIN', 0],
    ['DATABASE_POOL_IDLE_TIMEOUT_MS', 0],
    ['DATABASE_POOL_CONNECTION_TIMEOUT_MS', 1]
  ];
  for (const [name, minimum] of poolSettings) {
    if (!validInteger(process.env[name], minimum)) {
      errors.push(`${name} must be an integer greater than or equal to ${minimum}`);
    }
  }
  if (validInteger(process.env.DATABASE_POOL_MAX, 1)
      && validInteger(process.env.DATABASE_POOL_MIN, 0)
      && Number(process.env.DATABASE_POOL_MIN || 0) > Number(process.env.DATABASE_POOL_MAX || 10)) {
    errors.push('DATABASE_POOL_MIN must not exceed DATABASE_POOL_MAX');
  }
  const origins = allowedOrigins();
  if (!origins.length) {
    errors.push('ALLOWED_ORIGINS must contain at least one trusted HTTPS origin');
  } else if (origins.some((origin) => !origin.startsWith('https://'))) {
    errors.push('Every ALLOWED_ORIGINS value must use HTTPS in production');
  }
  if (!String(process.env.APP_BASE_URL || '').startsWith('https://')) {
    errors.push('APP_BASE_URL must use HTTPS in production');
  }
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    errors.push('SMTP_HOST, SMTP_USER and SMTP_PASSWORD must be configured');
  }
  if (!process.env.PASSWORD_RESET_FROM) {
    errors.push('PASSWORD_RESET_FROM must be configured');
  }
  if (String(process.env.PGPASSWORD || '').startsWith('replace-with-')
      || String(process.env.SMTP_PASSWORD || '').startsWith('replace-with-')) {
    errors.push('Placeholder database or SMTP passwords must be replaced');
  }
  if (enabled(process.env.PASSWORD_RESET_EXPOSE_TOKEN)) {
    errors.push('PASSWORD_RESET_EXPOSE_TOKEN must be false in production');
  }

  for (const name of [
    'AUTH_RATE_LIMIT_WINDOW_MS',
    'AUTH_LOGIN_RATE_LIMIT_MAX',
    'AUTH_REGISTER_RATE_LIMIT_MAX',
    'WORKER_HEARTBEAT_MAX_AGE_MS'
  ]) {
    if (process.env[name] !== undefined
        && (!Number.isInteger(Number(process.env[name])) || Number(process.env[name]) <= 0)) {
      errors.push(`${name} must be a positive integer`);
    }
  }

  if (errors.length) {
    throw new Error(`Invalid production configuration:\n- ${errors.join('\n- ')}`);
  }
}

export { enabled };
