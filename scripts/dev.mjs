// Starts the game and the multiplayer server together. Ctrl+C stops both.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const need = createRequire(import.meta.url);
const bin = (pkg, file) => join(dirname(need.resolve(`${pkg}/package.json`)), file);
const run = (args, env = {}) => spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, ...env } });
const kids = [run([bin('tsx', 'dist/cli.mjs'), 'server/index.ts'], { DEV_PORT: '5173' }), run([bin('vite', 'bin/vite.js'), '--host', '--port', '5173', '--strictPort'])];
const stop = () => { kids.forEach((k) => k.kill()); process.exit(); };
kids.forEach((k) => k.on('exit', (code) => { if (code) console.error(`\nStopped with an error (${code}). Is something else already using this port?`); stop(); }));
process.on('SIGINT', stop); process.on('SIGTERM', stop);
