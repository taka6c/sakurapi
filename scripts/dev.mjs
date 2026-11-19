import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function launch(name, command, args, cwd) {
  const child = spawn(command, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin,
  });

  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] berhenti dengan kode ${code}`);
    }
  });

  return child;
}

const serverProc = launch('server', 'node', ['--watch', 'src/index.js'], path.join(rootDir, 'server'));
const clientProc = launch('client', npmCmd, ['run', 'dev'], path.join(rootDir, 'client'));

function shutdown() {
  serverProc.kill();
  clientProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
