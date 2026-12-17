# Living Talk — Game Concept

**Genre:** Multiplayer talking / social web game
**Chosen:** 2026-12-17 — over dialogue-with-characters and story adventure.

## Core idea
Players join a shared living space and talk to each other in real time.
The talk *is* the game — not a side channel.

## What makes it a game, not just a chat room?
**Core loop locked 2026-12-17 18:37 IST: Free hangout — walk, talk, wave.**
No winners, no tasks. The loop is: walk the town → meet people → talk / react → drift to a hangout spot → new topic keeps it flowing.
- **Topics:** rotating conversation prompts in the top panel, "New topic" button, bots answer them.
- **Reactions:** 👋 😂 ❤️ 👍 🎉 — tap one, it floats over your character and shows in the log; bots react back. Four of them also play a gesture on your character (see below), so the reaction is visible as body language, not just an icon.
- **Gestures (keys 1–8):** wave, thumbs-up, peace, heart, point, clap, dance, shrug. Wave / Like / Love / Cheer reactions map to wave / thumbs-up / heart / dance; peace, point, clap and shrug have no reaction emoji and play locally only for now. (Status: built in the gestures lane — **verify at integration** that the keys and mapping landed as described.)
- **Hangout spots:** Fountain, Park, Café corner — standing in one names it; bots drift to spots, so people gather.
- **Social moves:** E to wave near someone (they wave back), Q to spin, keys 1–8 to gesture, variant switch live.

## 3D world — chosen 2026-12-17 18:32 IST
- **Three.js** for characters, environment, and buildings.
- One 3D town: plaza + fountain, streets, 7 buildings, trees, lamps.
- **Character presets:** Forest / Sunset / Ocean / Berry / Baddie / Cool / Gang / Slim / Chubby — one-tap looks, switchable live. Everyone sees the switch instantly.
- Player walks (WASD/arrows, Shift to run), camera follows, drag to look.
- **Real-time interaction, visible to everyone:** chat shows as a speech bubble over the speaker + in the log; walk up to someone and press **E** to wave — they wave back; **Q** to spin. Bots (Pip, Mara, Rio) wander, talk, and react, so the interaction model can be felt before real players join.

## Live protocol — his direction
- The live protocol is **for the website session only, not for any of the data**: it carries live presence, positions, chat, and interactions in real time. No player data is stored / persisted by it.
## Character creation — locked 2026-12-17 18:39 IST, expanded 2026-12-17
Creation screen before entering town, with a **live 3D preview side by
side with the controls** — every pick updates the preview instantly, so
what you see is exactly what walks into town:
- **Gender:** Male / Female — different body shape, hair, and (female) skirt
- **Cosmetics:** skin (8 tones), hair style (short / long / bun / curly / mohawk / ponytail / buzz / spiky) + hair colour (8), top (10 colours), bottom (8 colours), hat (none / cap / party hat / beanie / headphones)
- **Face:** eyebrows (soft / bold / arched / straight), eyes (round / happy / wink / sleepy), mouth (smile / grin / flat / open), face marks (none / blush / freckles)
- **Body:** build (slim / fit / heavy), height (short / normal / tall)
- **Accessories:** glasses (none / round / shades), earrings (none / stud / hoop), chain (none / gold / silver), backpack (none / pack)
- **Presets (9, one tap):** Forest — green top and cap, outdoorsy original; Sunset — warm terracotta tones, long hair; Ocean — cool blues, relaxed seaside look; Berry — purple tones with a party hat; Baddie — bold and confident, shades and gold chain; Cool — laid-back shades-and-headphones vibe; Gang — street style with cap and chain; Slim — slim build, tall and lean silhouette; Chubby — heavy build, round and cheerful silhouette.
- **Hands & gestures in creation:** characters have real low-poly hands (palm, four two-segment fingers, thumb, per-finger curl — geometry, not a `look` field, so the 17-field look is unchanged), and the creation screen has a **"try a gesture" row** under the live preview — tap a gesture (wave, thumbs-up, peace, heart, point, clap, dance, shrug) and the preview character plays it before you enter town. (Status: **verify at integration**.)
- **The `look` shape** (17 fields, validated identically by `cleanLook` on server and client — unknown/missing values fall back to defaults, so old looks still validate): `gender` (`male`, default), `skin` (`#f2c9a0`, default), `hairColor` (`#222222`, default), `hairStyle` (`short`, default), `top` (`#2e7a4a`, default), `bottom` (`#143e32`, default), `hat` (`none`, default), `eyebrows` (`soft`), `eyes` (`round`), `mouth` (`smile`), `face` (`none`), `body` (`fit`), `height` (`normal`), `glasses` (`none`), `earrings` (`none`), `chain` (`none`), `backpack` (`none`). Full allowed-value lists live in `README.md` (Character look) and in `server/server.mjs` / `game/src/characters.js`.
- Full creation any time by reopening the screen. A look change is a `setLook` action — everyone sees it live.

## Multiplayer + packaging — built 2026-12-17, Restless Protocol

- **Server:** `server/server.mjs`, port 4780 (`PORT` env override), `node server/server.mjs` or `npm start`
- **Live query:** `town` → `{ players, messages, topicIndex, topic }` — one subscribe, server pushes JSON diffs
- **Actions:** `join`, `setLook`, `move` (throttled, ~8/sec), `heartbeat`, `say`, `react`, `wave` (target waves back, server-side), `setTopic`
- **Auth:** token `living-talk`; wrong tokens rejected
- **Live only, no data:** in-memory only, no disk/DB; players pruned ~30s after disconnect; restart = empty town. Offline outbox + resume replay come free from the Restless client.
- **Client connector:** `game/src/net.js` exports `connectLive({ onTown, onStatus, onError })` → `{ live, myId, doIt, close, isLive }`, plus `TOKEN = 'living-talk'` and `WS_PATH = '/restless'`. It dynamically imports `@restless/client` (import map → `/vendor/client/src/index.js`, served by the server) and rejects when there is no server, so the game falls back to bots.
- **Server routes:** `/` serves `game/index.html`; `/health` reports `{ ok, players, messages, topicIndex, uptimeSeconds, startedAt }`; `/vendor/{client,protocol}/` serves the built Restless packages; `/src/*.js` serves the modular game code under `game/src/`. Graceful shutdown on SIGINT/SIGTERM.
- **Packaging:** `package.json` (`living-talk` 0.1.0, private, `type: module`, `start`/`dev` → `node server/server.mjs`). No npm dependencies to install — Restless is wired to the local built packages in `~/workspace/restless-fresh`; see `server/README.md`.
- **Verified:** two Node Restless clients see each other, moves, chat and reactions; bad token rejected. Game serves the built `@restless/client` + `@restless/protocol` at `/vendor/`.
- **Offline fallback:** opening `game/index.html` without the server still works, with bots (Pip, Mara, Rio) instead of real players.

## First vertical slice (planned)
- One 3D town room, join with a nickname + variant
- See who is online, with avatars / presence, in 3D
- Talk in real time (text first, speech bubbles)
- Wave / react near other players, visible live
- Works for 2–8 players in a room

## Open questions
- Text first, or voice first?
- Nickname-only, or accounts?
- Room size? Public rooms or private invite links?
- Moderation / reporting?
- Deploy target / repo? (GeltraxGT, per his standing direction for new work — confirm when publishing.)
