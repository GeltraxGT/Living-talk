# Living Talk server — real multiplayer on Restless Protocol

Live state only, no persistence. The Restless live query `town` carries
presence, positions, chat, reactions, waves and the topic for the website
session. Nothing is stored to disk or a database — players vanish ~30s
after they disconnect, and a restart starts an empty town.

## Run

```bash
cd ~/workspace/Living-Talk
node server/server.mjs
# or: npm start
# Living Talk live: http://localhost:4780
```

Port 4780 by default, overridable with `PORT` (`PORT=5000 node server/server.mjs`).
Stop with Ctrl-C — the server shuts down gracefully (SIGINT/SIGTERM)
and discards the in-memory town.

Open http://localhost:4780 in **two tabs / two browsers** (different names)
to see two real players in the same town, walking, talking and waving
in real time.

## Routes

- `/` — the game (`game/index.html`)
- `/health` — `{ ok, players, messages, topicIndex, uptimeSeconds, startedAt }`
- `/restless` — the Restless Protocol WebSocket endpoint
- `/vendor/client/` and `/vendor/protocol/` — the built `@restless/client`
  and `@restless/protocol` packages, so the page's import map resolves
- `/src/*.js` — the modular game code in `game/src/` (e.g. `/src/net.js`)

## Protocol summary

- **Live query:** `town` → `{ players, messages, topicIndex, topic, updatedAt }`
- **Actions:** `join`, `setLook`, `move`, `heartbeat`, `say`, `react`, `wave`, `setTopic`
- **Auth token:** `living-talk` (wrong tokens are rejected — verified)
- **Live only, no data:** in-memory only, no disk/DB; players pruned
  ~30s after disconnect (heartbeat every 5s, stale after 30s);
  a restart starts an empty town.
- Server pushes JSON diffs only; clients keep a live replica via
  `@restless/client` (`live("town")`) and send actions with `doIt()`.
  Offline actions queue in the client outbox and flush on reconnect;
  resume replays missed frames by `sessionId` + `lastSeq`.

The browser side of this lives in `game/src/net.js`:
`connectLive({ onTown, onStatus, onError })` → `{ live, myId, doIt, close, isLive }`,
with `TOKEN = 'living-talk'` and `WS_PATH = '/restless'`. It rejects when
there is no server, so the game falls back to bots (see below).

## Offline fallback

Without the server, the game still opens from any static server
(`npm run static`, or `python3 -m http.server` in `game/`) in offline
mode with bots — the creation screen says so. `connectLive()` rejects
when there is no server, and the page plays with bots (Pip, Mara, Rio)
instead of real players. Double-clicking `game/index.html` directly
does **not** work: browsers block ES modules from `file://`, so the
game never boots (the page now says that instead of sitting dead).

The server uses the built Restless Protocol v1 packages, vendored into
this repo (`server/vendor/`, `game/vendor/`) — the source of truth is
`~/workspace/restless-fresh` (packages/server, client, protocol).
When Restless is published to npm, swap those for `@restless/*` from
npm — the wire protocol is the same v1. The only runtime dependency
is `ws` (`npm install` once).

## Verified 2026-12-17

Two Node Restless clients: both see each other, moves, chat and
reactions arrive on the other client, bad token rejected.
