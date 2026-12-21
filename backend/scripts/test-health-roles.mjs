import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { HealthService } = require('../dist/health/health.service.js');

function makeConfig(values) {
  return {
    get(key, fallback) {
      return key in values ? values[key] : fallback;
    },
  };
}

async function run() {
  const okService = new HealthService(
    makeConfig({
      NODE_ENV: 'production',
      EXPECTED_DB_NAME: 'plcreations_smartqr',
      EXPECTED_DB_ROLE: 'smartqrstagingdb_ey07_user',
    }),
    {
      $queryRaw: async () => [
        {
          database_name: 'plcreations_smartqr',
          session_role: 'smartqrstagingdb_ey07_user',
          current_role: 'smartqrstagingdb_ey07_user',
          active_role: 'none',
          can_use_public: true,
          can_create_public: true,
        },
      ],
    },
  );

  const okRes = await okService.getDbHealth();
  assert.equal(okRes.status, 'ok');
  assert.equal(okRes.databaseVerified, true);
  assert.equal(okRes.roleVerified, true);
  assert.equal(okRes.role, 'smartqrstagingdb_ey07_user');
  assert.equal(okRes.sessionRole, 'smartqrstagingdb_ey07_user');
  assert.equal(okRes.currentRole, 'smartqrstagingdb_ey07_user');
  assert.equal(okRes.activeRole, 'none');

  const switchedService = new HealthService(
    makeConfig({
      NODE_ENV: 'production',
      EXPECTED_DB_NAME: 'plcreations_smartqr',
      EXPECTED_DB_ROLE: 'smartqrstagingdb_ey07_user',
    }),
    {
      $queryRaw: async () => [
        {
          database_name: 'plcreations_smartqr',
          session_role: 'smartqrstagingdb_ey07_user',
          current_role: 'smartqr_app',
          active_role: 'smartqr_app',
          can_use_public: true,
          can_create_public: true,
        },
      ],
    },
  );

  const switchedRes = await switchedService.getDbHealth();
  assert.equal(switchedRes.status, 'error');
  assert.equal(switchedRes.databaseVerified, true);
  assert.equal(switchedRes.roleVerified, false);
  assert.equal(switchedRes.role, 'smartqr_app');
  assert.equal(switchedRes.sessionRole, 'smartqrstagingdb_ey07_user');
  assert.equal(switchedRes.currentRole, 'smartqr_app');
  assert.equal(switchedRes.activeRole, 'smartqr_app');
  assert.ok(switchedRes.error);

  const liveness = okService.getHealth();
  assert.equal(liveness.status, 'ok');
  assert.equal(liveness.service, 'smartqr-backend');

  console.log('HEALTH_ROLE_DIAGNOSTIC_TESTS: 3/3 PASS');
}

await run();
