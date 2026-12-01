import test from 'node:test';
import assert from 'node:assert/strict';
import { mayExposeResetToken } from '../src/services/passwordResetService.js';
import { validateProductionConfig } from '../src/config.js';
import { trustedRequestOrigin } from '../src/middleware/auth.js';

const requiredProductionEnv = {
  NODE_ENV: 'production',
  JWT_SECRET: 'production-test-secret-that-is-long-enough-12345',
  DATABASE_URL: 'postgres://test:test@localhost:5432/test',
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

test('trusts only explicitly configured request origins', () => {
  withEnvironment({
    ALLOWED_ORIGINS: 'https://trusted.penny.test',
    APP_BASE_URL: 'https://host-header.example.test'
  }, () => {
    const request = {
      protocol: 'https',
      get: (name) => name === 'origin'
        ? 'https://host-header.example.test'
        : 'host-header.example.test'
    };

    assert.equal(trustedRequestOrigin(request), false);
    request.get = (name) => name === 'origin'
      ? 'https://trusted.penny.test'
      : 'attacker-controlled.example.test';
    assert.equal(trustedRequestOrigin(request), true);
  });
});

test('production validation rejects invalid reliability limits', () => {
  withEnvironment({
    ...requiredProductionEnv,
    AUTH_LOGIN_RATE_LIMIT_MAX: '0',
    WORKER_HEARTBEAT_MAX_AGE_MS: 'not-a-number'
  }, () => {
    assert.throws(
      () => validateProductionConfig(),
      /AUTH_LOGIN_RATE_LIMIT_MAX must be a positive integer.*WORKER_HEARTBEAT_MAX_AGE_MS/s
    );
  });
});
