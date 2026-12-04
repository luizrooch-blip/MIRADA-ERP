import { spawn } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

const subcommand = process.argv[2] || 'dev';
const rawArgs = process.argv.slice(3);

let port =
  process.env.DEFAULT_APP_PORT ||
  (process.env.PORT && process.env.PORT !== process.env.NGINX_PORT ? process.env.PORT : '3000');
let host = process.env.HOST || process.env.HOSTNAME || '0.0.0.0';
const passThrough = [];

for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];
  if (arg === '--host') {
    if (rawArgs[i + 1] && !rawArgs[i + 1].startsWith('-')) {
      host = rawArgs[++i];
    } else {
      host = '0.0.0.0';
    }
  } else if (arg.startsWith('--host=')) {
    host = arg.split('=')[1] || '0.0.0.0';
  } else if (arg === '-H' || arg === '--hostname') {
    if (rawArgs[i + 1] && !rawArgs[i + 1].startsWith('-')) {
      host = rawArgs[++i];
    }
  } else if (arg.startsWith('--hostname=')) {
    host = arg.split('=')[1] || host;
  } else if (arg === '--port' || arg === '-p') {
    if (rawArgs[i + 1] && !rawArgs[i + 1].startsWith('-')) {
      port = rawArgs[++i];
    }
  } else if (arg.startsWith('--port=')) {
    port = arg.split('=')[1] || port;
  } else {
    passThrough.push(arg);
  }
}

const nextArgs =
  subcommand === 'dev' || subcommand === 'start'
    ? [nextBin, subcommand, '-p', port, '-H', host, ...passThrough]
    : [nextBin, subcommand, ...passThrough];

const childEnv = { ...process.env };
if (subcommand === 'build' || subcommand === 'start') {
  childEnv.NODE_ENV = 'production';
}

const child = spawn(process.execPath, nextArgs, {
  stdio: 'inherit',
  env: childEnv,
});

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
