// Local servers are owned by this test process; port zero avoids collisions.
const { spawn } = require('node:child_process');
const path = require('node:path');

exports.isTemporary = () => process.env.APP_ENV === 'test' && /^thpt_tmp_[a-f0-9]{24}$/.test(process.env.THPT_DB_DATABASE || '');
exports.startServers = async (env, count) => {
  const servers = [];
  try {
    for (let i = 0; i < count; i++) {
      const child = spawn(process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe', ['-S', '127.0.0.1:0', '-t', 'public', 'public/index.php'], { cwd: path.resolve(__dirname, '..'), env, stdio: ['ignore', 'ignore', 'pipe'] });
      servers.push(child);
      const port = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('isolated server did not start')), 15000);
        child.stderr.on('data', chunk => {
          const match = String(chunk).match(/Development Server \(http:\/\/127\.0\.0\.1:(\d+)\) started/);
          if (match) { clearTimeout(timer); resolve(Number(match[1])); }
        });
        child.once('error', error => { clearTimeout(timer); reject(error); });
        child.once('exit', code => { clearTimeout(timer); reject(Error('isolated server exited: ' + code)); });
      });
      child.testPort = port;
    }
    return servers;
  } catch (error) { servers.forEach(server => server.kill()); throw error; }
};

exports.startVite = async (env, apiPort) => {
  const frontend = path.resolve(__dirname, '../../frontend');
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '0', '--strictPort', '--bypass-lock'], {
    cwd: frontend, env: { ...env, API_TARGET: 'http://127.0.0.1:' + apiPort }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr.resume();
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('isolated Vite did not start')), 30000);
      child.stdout.on('data', chunk => {
        const match = String(chunk).match(/http:\/\/127\.0\.0\.1:(\d+)\//);
        if (match) { clearTimeout(timer); resolve(Number(match[1])); }
      });
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('exit', code => { clearTimeout(timer); reject(Error('isolated Vite exited: ' + code)); });
    });
    child.testPort = port;
    return child;
  } catch (error) { child.kill(); throw error; }
};
