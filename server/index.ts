import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import express from 'express';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { BakeryRoom } from './bakery';

/** Runs the multiplayer rooms and, once built, serves the game itself from the same address. */
const port = Number(process.env.PORT ?? 2567), dist = resolve(import.meta.dirname, '../dist');
const app = express();
app.get('/health', (_req, res) => { res.json({ ok: true }); });
if (existsSync(dist)) app.use(express.static(dist, { maxAge: '1h' }));

const http = createServer(app);
http.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code !== 'EADDRINUSE') return;
  console.error(`\n  Port ${port} is already in use. Little Oven may already be running in another window: close it and try again.\n`);
  process.exit(1);
});
const server = new Server({ greet: false, transport: new WebSocketTransport({ server: http, maxPayload: 3 * 1024 * 1024 }) });
server.define('bakery', BakeryRoom);
await server.listen(port);

const addresses = Object.values(networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a!.address);
const playAt = process.env.DEV_PORT ?? (existsSync(dist) ? String(port) : null);
console.log(`\n  Little Oven multiplayer is ready on port ${port}`);
if (playAt) { console.log(`  You:     http://localhost:${playAt}`); addresses.forEach((a) => console.log(`  Friends on the same Wi-Fi: http://${a}:${playAt}`)); }
console.log('');
