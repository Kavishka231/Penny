import test from 'node:test';
import assert from 'node:assert/strict';
import { mayExposeResetToken } from '../src/services/passwordResetService.js';
import { validateProductionConfig } from '../src/config.js';
import { buildDatabasePoolOptions } from '../src/databaseConfig.js';

const requiredProductionEnv = {
  NODE_ENV: 'production',
  JWT_SECRET: 'production-test-secret-that-is-long-enough-12345',
  DATABASE_URL: 'postgres://test:test@localhost:5432/test',
  DATABASE_SSL: 'true',
  DATABASE_SSL_REJECT_UNAUTHORIZED: 'true',
  DATABASE_SSL_CA_FILE: '/run/secrets/rds-ca.pem',
  ALLOWED_ORIGINS: 'https://penny.example.test',
  APP_BASE_URL: 'https://penny.example.test',
  SMTP_HOST: 'smtp.example.test',
  SMTP_USER: 'smtp-user',
  SMTP_PASSWORD: 'smtp-password',
  PASSWORD_RESET_FROM: 'Penny <no-reply@penny.example.test>',
  PASSWORD_RESET_EXPOSE_TOKEN: 'false'
};

function withEnvironment(values, callback) {
  const previous = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  try {
    return callback();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('reset-token fallback is available only in development or test', () => {
  withEnvironment({ NODE_ENV: 'development', PASSWORD_RESET_EXPOSE_TOKEN: 'true' }, () => {
    assert.equal(mayExposeResetToken(), true);
  });

  withEnvironment({ NODE_ENV: 'production', PASSWORD_RESET_EXPOSE_TOKEN: 'true' }, () => {
    assert.equal(mayExposeResetToken(), false);
  });
});

test('production validation rejects reset-token exposure', () => {
  withEnvironment({ ...requiredProductionEnv, PASSWORD_RESET_EXPOSE_TOKEN: 'true' }, () => {
    assert.throws(() => validateProductionConfig(), /PASSWORD_RESET_EXPOSE_TOKEN must be false/);
  });

  withEnvironment(requiredProductionEnv, () => {
    assert.doesNotThrow(() => validateProductionConfig());
  });
});

test('production validation requires verified TLS for DATABASE_URL', () => {
  withEnvironment({ ...requiredProductionEnv, DATABASE_SSL_REJECT_UNAUTHORIZED: 'false' }, () => {
    assert.throws(() => validateProductionConfig(), /DATABASE_SSL_REJECT_UNAUTHORIZED/);
  });

  withEnvironment({ ...requiredProductionEnv, DATABASE_SSL_CA_FILE: '' }, () => {
    assert.throws(() => validateProductionConfig(), /DATABASE_SSL_CA_FILE/);
  });
});

test('production validation rejects invalid database pool limits', () => {
  withEnvironment({
    ...requiredProductionEnv,
    DATABASE_POOL_MAX: '5',
    DATABASE_POOL_MIN: '6'
  }, () => {
    assert.throws(() => validateProductionConfig(), /DATABASE_POOL_MIN must not exceed DATABASE_POOL_MAX/);
  });

  withEnvironment({ ...requiredProductionEnv, DATABASE_POOL_MAX: 'unlimited' }, () => {
    assert.throws(() => validateProductionConfig(), /DATABASE_POOL_MAX must be an integer/);
  });
});

test('database pool uses the configured CA and connection limits', () => {
  const options = buildDatabasePoolOptions({
    DATABASE_URL: 'postgres://penny:secret@db.example.test:5432/penny',
    DATABASE_SSL: 'true',
    DATABASE_SSL_REJECT_UNAUTHORIZED: 'true',
    DATABASE_SSL_CA_FILE: '/rds-ca.pem',
    DATABASE_POOL_MAX: '20',
    DATABASE_POOL_MIN: '2',
    DATABASE_POOL_IDLE_TIMEOUT_MS: '45000',
    DATABASE_POOL_CONNECTION_TIMEOUT_MS: '7000'
  }, (file, encoding) => {
    assert.equal(file, '/rds-ca.pem');
    assert.equal(encoding, 'utf8');
    return 'trusted-ca';
  });

  assert.equal(options.connectionString, 'postgres://penny:secret@db.example.test:5432/penny');
  assert.deepEqual(options.ssl, { rejectUnauthorized: true, ca: 'trusted-ca' });
  assert.equal(options.max, 20);
  assert.equal(options.min, 2);
  assert.equal(options.idleTimeoutMillis, 45000);
  assert.equal(options.connectionTimeoutMillis, 7000);
});
