import fs from 'fs';

function optionalInteger(value, fallback) {
  return value === undefined || value === '' ? fallback : Number(value);
}

export function buildDatabasePoolOptions(env = process.env, readFile = fs.readFileSync) {
  const options = {
    max: optionalInteger(env.DATABASE_POOL_MAX, 10),
    min: optionalInteger(env.DATABASE_POOL_MIN, 0),
    idleTimeoutMillis: optionalInteger(env.DATABASE_POOL_IDLE_TIMEOUT_MS, 30_000),
    connectionTimeoutMillis: optionalInteger(env.DATABASE_POOL_CONNECTION_TIMEOUT_MS, 10_000)
  };

  if (env.DATABASE_URL) options.connectionString = env.DATABASE_URL;

  if (env.DATABASE_SSL === 'true') {
    options.ssl = {
      rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false'
    };
    if (env.DATABASE_SSL_CA_FILE) {
      options.ssl.ca = readFile(env.DATABASE_SSL_CA_FILE, 'utf8');
    }
  }

  return options;
}
