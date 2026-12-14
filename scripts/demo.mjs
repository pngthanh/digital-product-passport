import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv, stripVTControlCharacters } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'node:net';

const win = process.platform === 'win32';
const children = new Set();
const token = () => randomBytes(32).toString('hex');
const db = 'dpp-preview-' + token().slice(0, 12);
const uploads = mkdtempSync(join(tmpdir(), db));
const env = {
  ...process.env,
  ...parseEnv(readFileSync('.env.example', 'utf8')),
  PRISMA_DATABASE: 'demo',
  CHAIN_ID: '31337',
  RPC_URL: 'http://127.0.0.1:8545',
  RPC_FALLBACK_URL: '',
  JWT_SECRET: token(),
  REGISTRAR_SIGNER_PRIVATE_KEY: '0x' + token(),
  POSTGRES_PASSWORD: token(),
  POSTGRES_DB: 'dpp_demo',
  TEST_DATABASE_URL: '',
  UPLOAD_DIR: uploads,
  DPP_PREVIEW: '1',
  API_INTERNAL_URL: 'http://127.0.0.1:4000/api/v1',
  DEMO_PASSWORD: 'Aa1!' + token().slice(0, 20),
};
let stopped = false,
  started = false;
function cleanup() {
  if (stopped) return;
  stopped = true;
  for (const child of children) {
    if (!child.pid) continue;
    if (win) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {}
    }
  }
  if (started) spawnSync('docker', ['stop', '-t', '2', db], { stdio: 'ignore', timeout: 15000 });
  rmSync(uploads, { recursive: true, force: true, maxRetries: 3 });
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    cleanup();
    process.exit(0);
  });
process.once('exit', cleanup);
function run(exe, args, background = false) {
  const child = spawn(exe, args, {
    env,
    detached: !win,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  let output = '';
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (chunk) => {
      output = (output + chunk).slice(-16000);
    });
  const result = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => {
      children.delete(child);
      if (stopped) return;
      if (code === 0 && !background) return resolve(stripVTControlCharacters(output));
      const safe = stripVTControlCharacters(output)
        .replace(/0x[0-9a-f]{64}/gi, '[key]')
        .replaceAll(env.POSTGRES_PASSWORD, '***')
        .replaceAll(env.JWT_SECRET, '***')
        .replaceAll(env.DEMO_PASSWORD, '***');
      reject(new Error(args.slice(0, 4).join(' ') + '\n' + safe.slice(-1800)));
    });
  });
  if (background) {
    result.catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
    return;
  }
  return result;
}
const docker = (...args) => run('docker', args);
const pnpm = (...args) => run(process.execPath, [process.env.npm_execpath, ...args]);
async function wait(name, check) {
  for (let i = 0; i < 120; i++) {
    try {
      if (await check()) return;
    } catch {}
    await sleep(1000);
  }
  throw new Error('Timeout: ' + name);
}
async function main() {
  for (const port of [3000, 4000, 8545])
    await new Promise((resolve, reject) => {
      const server = createServer();
      server.once('error', () => reject(new Error('Port busy: ' + port)));
      server.listen(port, '127.0.0.1', () => server.close(resolve));
    });
  console.log('1/4 PostgreSQL');
  await docker(
    'run',
    '--rm',
    '-d',
    '--name',
    db,
    '-p',
    '127.0.0.1::5432',
    '-e',
    'POSTGRES_PASSWORD',
    '-e',
    'POSTGRES_USER',
    '-e',
    'POSTGRES_DB',
    'postgres:17-alpine',
  );
  started = true;
  const port = (await docker('port', db, '5432/tcp')).trim().match(/^127\.0\.0\.1:(\d+)$/)?.[1];
  if (!port) throw new Error('Missing Docker port');
  env.DATABASE_URL =
    'postgresql://dpp:' + env.POSTGRES_PASSWORD + '@127.0.0.1:' + port + '/dpp_demo';
  await wait('PostgreSQL', async () => {
    await docker('exec', db, 'pg_isready', '-h', '127.0.0.1', '-U', 'dpp', '-d', 'dpp_demo');
    return true;
  });
  await pnpm('db:deploy');
  console.log('2/4 Hardhat');
  await pnpm('contracts:compile');
  run(
    process.execPath,
    [process.env.npm_execpath, '--filter', '@dpp/contracts', 'node', '--hostname', '127.0.0.1'],
    true,
  );
  await wait(
    'Hardhat',
    async () =>
      (
        await (
          await fetch(env.RPC_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
          })
        ).json()
      ).result === '0x7a69',
  );
  for (const part of ['', 'products:', 'services:', 'inspections:', 'transfers:', 'lifecycle:']) {
    const script = 'deploy:' + part + 'local';
    console.log(script);
    const out = await pnpm('--filter', '@dpp/contracts', script);
    const values = [...out.matchAll(/([A-Z_]+(?:_ADDRESS|_DEPLOY_BLOCK))=(0x[\da-fA-F]{40}|\d+)/g)];
    if (values.length !== (part === 'products:' ? 3 : 2))
      throw new Error('Unexpected output: ' + script);
    for (const [, key, value] of values) env[key] = value;
  }
  console.log('3/4 API, worker, web');
  await pnpm('--filter', '@dpp/api', 'build');
  for (const file of ['main', 'worker'])
    run(process.execPath, ['apps/api/dist/' + file + '.js'], true);
  run(
    process.execPath,
    [
      process.env.npm_execpath,
      '--filter',
      '@dpp/web',
      'exec',
      'next',
      'dev',
      '--hostname',
      '127.0.0.1',
      '--port',
      '3000',
    ],
    true,
  );
  await wait('API', async () => (await fetch(env.API_INTERNAL_URL + '/health/ready')).ok);
  console.log('4/4 Demo data');
  const seed = await pnpm('--filter', '@dpp/api', 'demo:seed');
  const url = seed.match(/http:\/\/localhost:3000\/p\/[a-zA-Z0-9_-]+/)?.[0];
  if (!url) throw new Error('Missing passport link');
  const page = await fetch(url.replace('localhost', '127.0.0.1'));
  if (!page.ok || !(await page.text()).includes('ABC-2026-000128'))
    throw new Error('Check passport: ' + url);
  console.log('Ready:', url);
  const roles = [
    'Admin',
    'Nhà sản xuất',
    'Cửa hàng',
    'Trung tâm bảo hành',
    'Chủ sở hữu',
    'Người mua',
    'Tài khoản giả',
  ];
  const accounts = [...seed.matchAll(/#(\d+)\s+0x[a-f0-9]{40}\s+(\S+@\S+)/gi)].map(
    ([, id, email]) => ({ id: Number(id), email }),
  );
  if (accounts.length !== roles.length || accounts[0].email !== 'admin@demo.dpp.vn')
    throw new Error('Unexpected demo accounts');
  if (process.argv.includes('--check')) {
    for (const { id, email } of accounts) {
      const login = await fetch(env.API_INTERNAL_URL + '/auth/login', {
        method: 'POST',
        headers: { origin: env.WEB_ORIGIN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: env.DEMO_PASSWORD }),
      });
      const cookie = login.headers
        .getSetCookie()
        .find((value) => value.startsWith('dpp_session='))
        ?.split(';')[0];
      if (!login.ok || !cookie) throw new Error('Login failed: ' + email);
      const me = await (
        await fetch(env.API_INTERNAL_URL + '/auth/me', { headers: { cookie } })
      ).json();
      if (
        me.account?.email !== email ||
        me.account.systemRole !== (id === 0 ? 'ADMIN' : 'USER') ||
        !me.wallets?.some((wallet) => wallet.status === 'ACTIVE')
      )
        throw new Error('Check role and wallet: ' + email);
    }
    console.log('Verified 7 logins, roles and active wallets.');
    cleanup();
  } else {
    console.log('Đăng nhập: http://localhost:3000/login');
    for (const { id, email } of accounts) console.log('#' + id, roles[id], email);
    if (process.stdout.isTTY)
      console.log('Mật khẩu chung chỉ dùng trong phiên này:', env.DEMO_PASSWORD);
    else console.log('Mở trực tiếp pnpm demo trong terminal để xem mật khẩu.');
    console.log('Ctrl+C to stop and discard this demo.');
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
