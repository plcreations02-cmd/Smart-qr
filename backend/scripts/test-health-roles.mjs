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

function makeService(expectedRole, row) {
  return new HealthService(
    makeConfig({
      NODE_ENV: 'production',
      EXPECTED_DB_NAME: 'plcreations_smartqr',
      EXPECTED_DB_ROLE: expectedRole,
    }),
    { $queryRaw: async () => [row] },
  );
}

async function run() {
  const direct = await makeService('smartqr_app', {
    database_name: 'plcreations_smartqr',
    session_role: 'smartqr_app',
    current_role: 'smartqr_app',
    active_role: 'none',
    can_use_public: true,
    can_create_public: true,
  }).getDbHealth();
  assert.equal(direct.status, 'ok');
  assert.equal(direct.databaseVerified, true);
  assert.equal(direct.roleVerified, true);

  const rotated = await makeService('smartqrstagingdb_sc80_user', {
    database_name: 'plcreations_smartqr',
    session_role: 'smartqrstagingdb_sc80_user',
    current_role: 'smartqr_app',
    active_role: 'smartqr_app',
    can_use_public: true,
    can_create_public: true,
  }).getDbHealth();
  assert.equal(rotated.status, 'ok');
  assert.equal(rotated.databaseVerified, true);
  assert.equal(rotated.roleVerified, true);
  assert.equal(rotated.sessionRole, 'smartqrstagingdb_sc80_user');
  assert.equal(rotated.currentRole, 'smartqr_app');

  const wrongSession = await makeService('smartqrstagingdb_sc80_user', {
    database_name: 'plcreations_smartqr',
    session_role: 'unexpected_login_user',
    current_role: 'smartqr_app',
    active_role: 'smartqr_app',
    can_use_public: true,
    can_create_public: true,
  }).getDbHealth();
  assert.equal(wrongSession.status, 'error');
  assert.equal(wrongSession.roleVerified, false);

  const wrongEffective = await makeService('smartqrstagingdb_sc80_user', {
    database_name: 'plcreations_smartqr',
    session_role: 'smartqrstagingdb_sc80_user',
    current_role: 'other_role',
    active_role: 'other_role',
    can_use_public: true,
    can_create_public: true,
  }).getDbHealth();
  assert.equal(wrongEffective.status, 'error');
  assert.equal(wrongEffective.roleVerified, false);

  const privileged = await makeService('smartqrstagingdb_sc80_user', {
    database_name: 'plcreations_smartqr',
    session_role: 'smartqrstagingdb_sc80_user',
    current_role: 'postgres',
    active_role: 'postgres',
    can_use_public: true,
    can_create_public: true,
  }).getDbHealth();
  assert.equal(privileged.status, 'error');
  assert.equal(privileged.roleVerified, false);

  console.log('HEALTH_ROLE_DIAGNOSTIC_TESTS: 5/5 PASS');
}

await run();
