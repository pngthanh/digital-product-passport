import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const template = readFileSync('.env.example', 'utf8');
const defaults = parseEnv(template);
const password = randomBytes(32).toString('hex');
const instance = randomBytes(8).toString('hex');
const values = {
  DPP_PROJECT: 'dpp-' + instance,
  DPP_INSTANCE: instance,
  POSTGRES_PASSWORD: password,
  JWT_SECRET: randomBytes(48).toString('base64url'),
  REGISTRAR_SIGNER_PRIVATE_KEY: '0x' + randomBytes(32).toString('hex'),
};
for (const name of ['DATABASE_URL', 'TEST_DATABASE_URL']) {
  const url = new URL(defaults[name]);
  if (url.hostname !== '127.0.0.1') throw new Error('Expected a local database');
  url.password = password;
  values[name] = url.href;
}
let content = template;
for (const [name, value] of Object.entries(values)) {
  const pattern = new RegExp('^' + name + '=.*$', 'gm');
  if (content.match(pattern)?.length !== 1) throw new Error('Check .env.example: ' + name);
  content = content.replace(pattern, name + '=' + value);
}
try {
  writeFileSync('.env', content, { flag: 'wx', mode: 0o600 });
  console.log(
    'Created .env for a new Monad Testnet installation. Continue with docs/installation.md.',
  );
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('Existing .env preserved. Use a fresh checkout for a new installation.');
  process.exitCode = 1;
}
