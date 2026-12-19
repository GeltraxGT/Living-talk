// Living Talk — real multiplayer server on Restless Protocol.
//
// Live state only, no persistence: the Restless live query "town" carries
// presence, positions, chat and interactions for the website session.
// Nothing is stored to disk or a database — players vanish ~30s after
// they disconnect, and a server restart starts an empty town.
//
// Run:  node server/server.mjs        (from ~/workspace/Living-Talk)
// Then: http://localhost:4780  — open it in two tabs / two browsers to
//       see two real players in the same town.
//
// Wiring: Restless Protocol is VENDORED into this repo, so a fresh clone
// works with nothing else checked out:
//   server/vendor/restless-server.mjs  — built @restless/server (v1 wire)
//   server/vendor/restless-protocol.mjs — built @restless/protocol
//   game/vendor/client/src/index.js    — built @restless/client (browser)
//   game/vendor/protocol/src/index.js  — built @restless/protocol (browser)
// Source of truth stays in ~/workspace/restless-fresh; when Restless is
// published to npm, swap these for "@restless/*" from npm — the wire
// protocol is the same v1. The only runtime dependency is `ws`
// (npm install once).

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRestlessServer } from './vendor/restless-server.mjs';

const here = dirname(fileURLToPath(import.meta.url)); // Living-Talk/server
const root = join(here, '..'); // Living-Talk

const PORT = Number(process.env.PORT ?? 4780);
const TOKEN = 'living-talk';
const TOPICS = [
  "What's the best game you've ever played, and why?",
  'If you could live in any game world, which one?',
  "What's a small thing that made your day today?",
  "Best food you've had this week?",
  "What song is stuck in your head right now?",
  'If the town had one new building, what should it be?',
  "What's your unpopular opinion about games?",
  "Tell us something you're looking forward to.",
];
const EMOJIS = new Set(['👋', '😂', '❤️', '👍', '🎉', '🌀']);
const STALE_MS = 30_000;

const players = new Map(); // sessionId -> player
const messages = []; // {id, playerId, name, text, at}, capped at 50
let topicIndex = 0;
let msgId = 0;

function cleanLook(look = {}) {
  const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);
  return {
    gender: pick(look.gender, ['male', 'female'], 'male'),
    skin: pick(look.skin, ['#f2c9a0', '#e8b88a', '#c98d5f', '#8a5a3b', '#ffd9b3', '#a06a3f', '#6b3f22', '#3d2417'], '#f2c9a0'),
    hairColor: pick(look.hairColor, ['#222222', '#6b4a2a', '#c96f4a', '#f2c14e', '#7a1f1f', '#3a5a8a', '#8a2a6a', '#e8e8e8'], '#222222'),
    hairStyle: pick(look.hairStyle, ['short', 'long', 'bun', 'curly', 'mohawk', 'ponytail', 'buzz', 'spiky'], 'short'),
    top: pick(look.top, ['#2e7a4a', '#c96f4a', '#4a7a96', '#8a6f9e', '#b8a24a', '#d84a6a', '#143e32', '#f2f2f2', '#222222', '#e85a3a'], '#2e7a4a'),
    bottom: pick(look.bottom, ['#143e32', '#333a4a', '#6b4a2a', '#5a3a6e', '#2e7a4a', '#8a2a3a', '#c9c9c9', '#1a1a1a'], '#143e32'),
    hat: pick(look.hat, ['none', 'cap', 'party', 'beanie', 'headphones'], 'none'),
    eyebrows: pick(look.eyebrows, ['soft', 'bold', 'arched', 'straight'], 'soft'),
    eyes: pick(look.eyes, ['round', 'happy', 'wink', 'sleepy'], 'round'),
    mouth: pick(look.mouth, ['smile', 'grin', 'flat', 'open'], 'smile'),
    face: pick(look.face, ['none', 'blush', 'freckles'], 'none'),
    body: pick(look.body, ['slim', 'fit', 'heavy'], 'fit'),
    height: pick(look.height, ['short', 'normal', 'tall'], 'normal'),
    glasses: pick(look.glasses, ['none', 'round', 'shades'], 'none'),
    earrings: pick(look.earrings, ['none', 'stud', 'hoop'], 'none'),
    chain: pick(look.chain, ['none', 'gold', 'silver'], 'none'),
    backpack: pick(look.backpack, ['none', 'pack'], 'none'),
  };
}
function spawn() {
  return { x: 6 + (Math.random() - 0.5) * 6, z: 6 + (Math.random() - 0.5) * 6, rot: Math.random() * Math.PI * 2 };
}
function publicPlayer(p) {
  return {
    id: p.id, name: p.name, look: p.look, x: p.x, z: p.z, rot: p.rot,
    lastSay: p.lastSay ?? null, lastReact: p.lastReact ?? null,
    wave: p.wave ?? null, spot: p.spot ?? null,
  };
}
function town() {
  return {
    players: [...players.values()].map(publicPlayer),
    messages: messages.map((m) => ({ ...m })),
    topicIndex, topic: TOPICS[topicIndex], updatedAt: Date.now(),
  };
}
function prune() {
  const now = Date.now();
  let changed = false;
  for (const [id, p] of players) {
    if (now - p.lastSeen > STALE_MS) { players.delete(id); changed = true; }
  }
  return changed;
}

const restless = createRestlessServer({
  auth: (token) => (token === TOKEN ? { id: 'living-talk-player' } : null),
});

restless.live('town', () => town());

restless.action('join', (args, ctx) => {
  const name = String(args?.name ?? 'Guest').trim().slice(0, 20) || 'Guest';
  const look = cleanLook(args?.look ?? {});
  const pos = spawn();
  const p = players.get(ctx.sessionId) ?? { id: ctx.sessionId, ...pos, lastSay: null, lastReact: null, wave: null };
  p.name = name; p.look = look; p.lastSeen = Date.now();
  players.set(ctx.sessionId, p);
  return { player: publicPlayer(p) };
});

restless.action('setLook', (args, ctx) => {
  const p = players.get(ctx.sessionId);
  if (!p) throw new Error('join first');
  p.look = cleanLook(args?.look ?? p.look);
  p.lastSeen = Date.now();
  return { player: publicPlayer(p) };
});

restless.action('move', (args, ctx) => {
  const p = players.get(ctx.sessionId);
  if (!p) throw new Error('join first');
  const clamp = (v) => Math.max(-46, Math.min(46, Number(v) || 0));
  p.x = clamp(args?.x ?? p.x); p.z = clamp(args?.z ?? p.z);
  p.rot = Number(args?.rot ?? p.rot) || 0;
  p.spot = typeof args?.spot === 'string' ? args.spot.slice(0, 30) : null;
  p.lastSeen = Date.now();
  return { ok: true };
});

restless.action('heartbeat', (_args, ctx) => {
  const p = players.get(ctx.sessionId);
  if (p) p.lastSeen = Date.now();
  return { ok: true };
});

restless.action('say', (args, ctx) => {
  const p = players.get(ctx.sessionId);
  if (!p) throw new Error('join first');
  const text = String(args?.text ?? '').trim().slice(0, 200);
  if (!text) throw new Error('empty message');
  const msg = { id: ++msgId, playerId: p.id, name: p.name, text, at: Date.now() };
  messages.push(msg);
  while (messages.length > 50) messages.shift();
  p.lastSay = { text, at: msg.at };
  p.lastSeen = Date.now();
  return { message: msg };
});

restless.action('react', (args, ctx) => {
  const p = players.get(ctx.sessionId);
  if (!p) throw new Error('join first');
  const emoji = EMOJIS.has(args?.emoji) ? args.emoji : '👋';
  p.lastReact = { emoji, at: Date.now() };
  p.lastSeen = Date.now();
  return { ok: true };
});

restless.action('wave', (args, ctx) => {
  const p = players.get(ctx.sessionId);
  if (!p) throw new Error('join first');
  const at = Date.now();
  p.wave = { targetId: args?.targetId ?? null, at };
  p.lastSeen = Date.now();
  const target = args?.targetId ? players.get(args.targetId) : null;
  if (target && target.id !== p.id) target.wave = { targetId: p.id, at };
  return { ok: true };
});

restless.action('setTopic', (args, _ctx) => {
  const i = Number(args?.index);
  if (!Number.isInteger(i) || i < 0 || i >= TOPICS.length) throw new Error('bad topic');
  topicIndex = i;
  return { topicIndex, topic: TOPICS[i] };
});

// Prune stale players every 5s and publish so everyone sees them leave.
const pruneTimer = setInterval(async () => {
  if (prune()) await restless.publish('town');
}, 5000);

const startedAt = Date.now();

// --- static hosting: the game, plus built Restless client/protocol ---
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
};
async function serveFile(res, file) {
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
    return true;
  } catch { return false; }
}
const vendorRoots = {
  client: join(root, 'game', 'vendor', 'client'),
  protocol: join(root, 'game', 'vendor', 'protocol'),
};

const httpServer = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = decodeURIComponent(url.pathname);
  if (path === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      ok: true,
      players: players.size, messages: messages.length, topicIndex,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      startedAt: new Date(startedAt).toISOString(),
    }));
    return;
  }
  if (path === '/' || path === '/index.html') {
    if (await serveFile(res, join(root, 'game', 'index.html'))) return;
  }
  const vendor = path.match(/^\/vendor\/(client|protocol)\/(.+)$/);
  if (vendor) {
    const vroot = vendorRoots[vendor[1]];
    const file = normalize(join(vroot, vendor[2]));
    if (file.startsWith(vroot) && (await serveFile(res, file))) return;
  }
  // Vendored Three.js (game/vendor/three.module.js, MIT) — the game must
  // not depend on a CDN at runtime. Served here; file:// does NOT work
  // (browsers block ES modules from file://) — use this server or
  // `npm run static` instead.
  if (path === '/vendor/three.module.js') {
    if (await serveFile(res, join(root, 'game', 'vendor', 'three.module.js'))) return;
  }
  // Modular game code: game/src/*.js served under /src/ (MIME .js),
  // so the game can import e.g. ./src/net.js when served from here.
  const src = path.match(/^\/src\/(.+)$/);
  if (src) {
    const srcRoot = join(root, 'game', 'src');
    const file = normalize(join(srcRoot, src[1]));
    if (file.startsWith(srcRoot) && file.endsWith('.js') && (await serveFile(res, file))) return;
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found — Living Talk server. Open / for the game.');
});

restless.attach(httpServer, '/restless');
httpServer.listen(PORT, () => {
  console.log(`Living Talk live: http://localhost:${PORT}  (Restless ws /restless, token "${TOKEN}")`);
  console.log('Open it in two tabs to see two real players in the same town.');
  console.log(`Health: http://localhost:${PORT}/health  ·  game modules: /src/*.js  ·  vendor: /vendor/{client,protocol}/`);
});

// Graceful shutdown: stop pruning, close the HTTP + Restless socket,
// then exit. In-memory town state is discarded (no persistence by design).
let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nLiving Talk shutting down (${signal}) — ${players.size} player(s) in town, state discarded (in-memory only).`);
  clearInterval(pruneTimer);
  httpServer.close(() => process.exit(0));
  // Don't hang on a stuck socket: force exit after a short grace period.
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
