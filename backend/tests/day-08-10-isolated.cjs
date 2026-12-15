// Run one legacy HTTP suite inside a utility-owned disposable schema.
// Start only servers owned by this process and shut them down before cleanup.
const { spawn, spawnSync } = require('node:child_process');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const day = process.argv[2];
if (!['08','09','10'].includes(day)) throw Error('Choose 08, 09 or 10');
const ui = process.argv[3] === '--ui';
if (process.argv[3] && !ui) throw Error('Unknown mode');
const php = process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe';
const probe = spawnSync(php, [path.join(__dirname, 'day-08-10-guard.php')], { env: process.env, stdio: 'inherit' });
if (probe.status !== 0) throw Error('Disposable schema ownership verification failed');
const reservePort = () => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    server.close(error => error ? reject(error) : resolve(port));
  });
});
const startServer = (port, router) => new Promise((resolve, reject) => {
  const proc = spawn(php, ['-S', '127.0.0.1:' + port, '-t', 'public', router], {
    cwd: path.dirname(__dirname), env: process.env, stdio: ['ignore','ignore','pipe'],
  });
  let ready = false;
  const timeout = setTimeout(() => { if (!ready) { proc.kill(); reject(Error('Test server start timed out')); } }, 10000);
  proc.stderr.on('data', data => {
    if (!ready && data.toString().includes('Development Server')) {
      ready = true; clearTimeout(timeout); resolve(proc);
    }
  });
  proc.once('error', error => { if (!ready) { clearTimeout(timeout); reject(error); } });
  proc.once('exit', () => { if (!ready) { clearTimeout(timeout); reject(Error('Test server did not start')); } });
});
const stop = proc => new Promise(resolve => {
  if (proc.exitCode !== null || proc.signalCode !== null) return resolve();
  proc.once('exit', resolve); proc.kill();
});
async function waitForDisconnectedDatabase() {
  // MariaDB can retain a server's socket briefly after PHP exits on Windows.
  for (let attempt = 0; attempt < 50; attempt++) {
    const check = spawnSync(php, [path.join(__dirname, 'day-08-10-guard.php'), '--drained'], { env: process.env, stdio: 'ignore' });
    if (check.status === 0) return;
    if (check.status !== 3) throw Error('Cannot verify database connection cleanup');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('Test database still has active connections');
}
(async () => {
  const servers = [];
  try {
    const port = await reservePort();
    let port2 = 0;
    if (day === '08' || ui) do { port2 = await reservePort(); } while (port2 === port);
    if (!ui) {
      const router = day === '08' ? 'tests/day-08-isolated-router.php' : 'public/index.php';
      servers.push(await startServer(port, router));
      if (port2) servers.push(await startServer(port2, router));
    }
    const env = { ...process.env, THPT_TEST_PORT: String(port), THPT_TEST_PORT_2: String(port2), THPT_TEST_UI_PORT: String(port2), THPT_TEST_PHP: php, THPT_PHP: php };
    // Never overwrite saved historical evidence in UI mode.
    if (ui) env.THPT_EVIDENCE_DIRECTORY = path.join(os.tmpdir(), 'thpt-isolated-ui-evidence', process.env.THPT_DB_DATABASE);
    const uiScript = day === '08' ? 'day-08-catalog-ui.cjs' : day === '09' ? 'day-09-teachers-ui.cjs' : 'day-10-profiles-ui.cjs';
    const testScript = ui ? path.join(__dirname, '../../frontend/tests', uiScript) : path.join(__dirname, 'day-' + day + '-http.cjs');
    const result = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [testScript], { env, stdio: 'inherit' });
      child.once('error', reject); child.once('exit', code => resolve(code));
    });
    if (result !== 0) throw Error('HTTP test failed; database retained for diagnostics');
  } finally { await Promise.all(servers.map(stop)); await waitForDisconnectedDatabase(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
