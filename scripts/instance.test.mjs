import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { deploymentIdForInstance } from '../packages/contracts/scripts/deployment-id.ts';
test('fresh installations isolate credentials, databases and deployment journals', (t) => {
  const create = () => {
    const cwd = mkdtempSync(join(tmpdir(), 'dpp-init-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    copyFileSync('.env.example', join(cwd, '.env.example'));
    const run = () =>
      execFileSync(process.execPath, [resolve('scripts/init-instance.mjs')], {
        cwd,
        stdio: 'pipe',
      });
    run();
    const read = () => readFileSync(join(cwd, '.env'), 'utf8');
    const original = read();
    assert.throws(run);
    assert.equal(read(), original);
    return parseEnv(original);
  };
  const a = create(),
    b = create();
  for (const key of [
    'JWT_SECRET',
    'REGISTRAR_SIGNER_PRIVATE_KEY',
    'POSTGRES_PASSWORD',
    'DPP_INSTANCE',
  ])
    assert.ok(a[key] && a[key] !== b[key]);
  for (const key of ['DATABASE_URL', 'TEST_DATABASE_URL'])
    assert.ok(new URL(a[key]).password === a.POSTGRES_PASSWORD);
  assert.equal(a.DPP_PROJECT, 'dpp-' + a.DPP_INSTANCE);
  assert.notEqual(a.DPP_PROJECT, b.DPP_PROJECT);
  assert.notEqual(a.DATABASE_URL, a.TEST_DATABASE_URL);
  const id = (instance) => deploymentIdForInstance('chain-10143-v2', instance);
  assert.notEqual(id(a.DPP_INSTANCE), id(b.DPP_INSTANCE));
  assert.equal(id('legacy'), 'chain-10143-v2');
  for (const bad of ['', '../old', '0']) assert.throws(() => id(bad));
});
