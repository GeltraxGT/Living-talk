# Living Talk

A web-based game. Workspace created 2026-12-17.

## What is it?
**Multiplayer talking / social web game** — chosen 2026-12-17.
Players join a shared living space and talk to each other in real time.
The talk *is* the game. See `docs/GAME-CONCEPT.md` for the open core-loop choice.

## Run it — real multiplayer
```bash
cd ~/workspace/Living-Talk
node server/server.mjs
# or: npm start
# open http://localhost:4780 in two tabs, different names
```
Real players, live via Restless Protocol — positions, chat, reactions,
waves and topics sync as diffs. See `server/README.md`.

**On your own laptop (fresh clone):** the repo is self-contained —
Restless Protocol is vendored in (`game/vendor/`, `server/vendor/`), so
a fresh clone works with nothing else checked out:
```bash
git clone https://github.com/GeltraxGT/Living-talk.git
cd Living-talk
npm install   # once — installs `ws`, the only dependency
npm start     # live town with real players at http://localhost:4780
```
Bots-only, no backend at all: `npm run static` (serves the game folder
at http://localhost:8000). When Restless is published to npm, the
vendored imports swap to `@restless/*` from npm — the wire protocol is
the same v1.

Offline (no backend, static only): serve the `game/` folder with any
static server — e.g. `cd game && python3 -m http.server 8000`, then open
http://localhost:8000 — same town, with bots instead of real players.
Double-clicking `game/index.html` directly does **not** work in Chrome:
browsers block ES modules from `file://`, so the page loads as a dead
shell and the game itself tells you that. Any static host works,
including GitHub Pages.

## No backend, almost no storage
- **No backend needed to play.** The game is plain static files (`game/`
  + vendored Three.js). Open it from any static host — including GitHub
  Pages — and it works with bots. The Node server (`server/`) is only
  for live multiplayer with real players, and it only ever holds the
  live town in memory: no database, no disk, nothing saved.
- **Only two tiny things are stored: your name and your character look**
  (about 1 KB, in the browser's localStorage, key
  `living-talk-player-v1`). Nothing else is stored — no chat, no
  positions, no analytics, no cookies, no account. Clear it any time
  with the browser's "clear site data".
- **Low memory by design:** the whole project is ~3.4 MB (Three.js
  1.3 MB is the biggest file, cached by the browser); the town reuses
  shared geometries/materials; chat and players are capped in memory
  and vanish when the tab closes.

## Drawbacks, honestly
- On a purely static host (GitHub Pages, no server) there are **no live
  players** — only bots. Real people in the same town need the Node
  server running somewhere reachable.
- Your name + look live only in that one browser; they don't follow
  you to another device.
- ~600 draw calls in the town: fine on a laptop, heavier on old phones.
- No touch controls yet: on a phone you can drag to look around, but
  there is no on-screen joystick to walk.

## What it is
3D town in Three.js, walkable character, buildings, bots wandering and
talking, chat as speech bubbles, E to wave. **Free hangout loop:**
rotating topics, emoji reactions, Fountain / Park / Café corner hangout
spots. **Character creation:** Male / Female, 8 skins, 8 hair styles +
colours, 10 tops, 8 bottoms, 5 hats, plus face (eyebrows / eyes / mouth /
face marks), body + height, and accessories (glasses, earrings, chain,
backpack) — live in town, changeable any time. The creation screen shows a
live 3D preview **side by side** with the controls, so every change is
visible instantly before entering town. 9 one-tap presets: Forest, Sunset,
Ocean, Berry, Baddie, Cool, Gang, Slim, Chubby (see below).
**Hands & gestures:** characters have real low-poly hands (palm, four
two-segment fingers, thumb, per-finger curl — see "Hands & gestures"
below) and 8 gestures on keys **1–8**.

## Hands & gestures
> Status: built in the hands/gestures lanes — **verify at integration**
> that the keys, the reaction mapping and the "try a gesture" row landed
> exactly as described here.

Characters no longer have mitten hands. Each hand is built on a wrist
pivot (`handL` / `handR`) at the end of the arm capsule, with a palm,
four two-segment fingers and a thumb, all in the character's skin
colour, and each finger curls independently — so a thumbs-up, a peace
sign and a fist all read as different poses, not the same blob. Hands
are geometry, not cosmetics: they are built from the existing `body` /
`gender` fields, so **no new `look` field** was needed (the 17-field
look in the table below is unchanged).

**Gestures — keys 1–8 in town:**

| Key | Gesture | What it looks like |
|---|---|---|
| `1` | Wave | Right arm raised beside the head, hand waving side to side (same as E near someone) |
| `2` | Thumbs-up | Right fist with the thumb up |
| `3` | Peace | Two fingers up in a V |
| `4` | Heart | Both hands together forming a heart over the chest |
| `5` | Point | Right arm extended, index finger pointing ahead |
| `6` | Clap | Hands meeting in front of the chest, clapping |
| `7` | Dance | Whole-body bounce with arms moving |
| `8` | Shrug | Both shoulders up, palms open |

**Reactions play gestures:** tapping a reaction also plays the matching
gesture on your character, so everyone in town sees it, not just the
floating icon — 👋 wave → wave, 👍 Like → thumbs-up, ❤️ Love → heart,
🎉 Cheer → dance. (😂 Laugh stays icon-only; it has no gesture.)
The four gestures without a reaction emoji — peace, point, clap, shrug —
play **locally only for now**: you see your own character do them, other
players don't (yet).

**Try a gesture in character creation:** the creation screen has a
"try a gesture" row under the preview — tap a gesture and the live
preview character plays it, so you can see how your look moves before
entering town.

## Character look — the `look` shape
One object, carried by the `join` / `setLook` actions and validated by
`cleanLook` on both the server (`server/server.mjs`) and the client
(`game/src/characters.js`) — same allowed values, same defaults, unknown
or missing values fall back to the default. Old looks with only the
original fields still validate: every new field fills in from its default.

| Field | Allowed values | Default |
|---|---|---|
| `gender` | `male`, `female` | `male` |
| `skin` | `#f2c9a0`, `#e8b88a`, `#c98d5f`, `#8a5a3b`, `#ffd9b3`, `#a06a3f`, `#6b3f22`, `#3d2417` (8 tones) | `#f2c9a0` |
| `hairColor` | `#222222`, `#6b4a2a`, `#c96f4a`, `#f2c14e`, `#7a1f1f`, `#3a5a8a`, `#8a2a6a`, `#e8e8e8` (8 colours) | `#222222` |
| `hairStyle` | `short`, `long`, `bun`, `curly`, `mohawk`, `ponytail`, `buzz`, `spiky` (8 styles) | `short` |
| `top` | `#2e7a4a`, `#c96f4a`, `#4a7a96`, `#8a6f9e`, `#b8a24a`, `#d84a6a`, `#143e32`, `#f2f2f2`, `#222222`, `#e85a3a` (10 colours) | `#2e7a4a` |
| `bottom` | `#143e32`, `#333a4a`, `#6b4a2a`, `#5a3a6e`, `#2e7a4a`, `#8a2a3a`, `#c9c9c9`, `#1a1a1a` (8 colours) | `#143e32` |
| `hat` | `none`, `cap`, `party`, `beanie`, `headphones` (5) | `none` |
| `eyebrows` | `soft`, `bold`, `arched`, `straight` | `soft` |
| `eyes` | `round`, `happy`, `wink`, `sleepy` | `round` |
| `mouth` | `smile`, `grin`, `flat`, `open` | `smile` |
| `face` | `none`, `blush`, `freckles` | `none` |
| `body` | `slim`, `fit`, `heavy` | `fit` |
| `height` | `short`, `normal`, `tall` | `normal` |
| `glasses` | `none`, `round`, `shades` | `none` |
| `earrings` | `none`, `stud`, `hoop` | `none` |
| `chain` | `none`, `gold`, `silver` | `none` |
| `backpack` | `none`, `pack` | `none` |

### Presets (9, one tap in the creation screen)
- **Forest** — green top and cap, outdoorsy original.
- **Sunset** — warm terracotta tones, long hair.
- **Ocean** — cool blues, relaxed seaside look.
- **Berry** — purple tones with a party hat.
- **Baddie** — bold and confident: shades, gold chain, statement style.
- **Cool** — laid-back shades-and-headphones vibe.
- **Gang** — street style with cap and chain.
- **Slim** — slim build, tall and lean silhouette.
- **Chubby** — heavy build, round and cheerful silhouette.

### Side-by-side creation preview
The creation screen puts the live 3D character preview **next to** the
option controls (not behind a separate step): pick a preset or tweak any
field and the preview updates immediately, so what you see is exactly
what walks into town. Reopen the screen any time from town — a look
change is a `setLook` action and everyone sees it live.

## Structure — complete package (built 2026-12-17 by a 4-lane swarm)
- `game/index.html` — the game shell: HUD, chat, character creation, game loop. Imports the modules below when served over http (a plain static server works, bots included); double-clicking the file does not work — browsers block ES modules from `file://`, and the page says so instead of sitting dead.
- `game/src/town.js` — 3D town: plaza, fountain, 8 buildings with windows/doors/roofs, trees, benches, lamps, café terrace, park, procedural ground textures, colliders, hangout spots
- `game/src/characters.js` — low-poly male/female characters: walk/idle/wave animation, cosmetics, name labels, 9 presets (Forest/Sunset/Ocean/Berry/Baddie/Cool/Gang/Slim/Chubby); real low-poly hands (palm, four two-segment fingers, thumb, per-finger curl) on wrist pivots `handL` / `handR`
- `game/src/ui.js` + `game/assets/icons/*.svg` (19 icons) — proper SVG icons for all UI chrome (reactions, spots, gender, send, topic, players); emoji only inside chat message text
- `game/src/ui.js` + `game/assets/icons/*.svg` (19 icons) — proper SVG icons for all UI chrome (reactions, spots, gender, send, topic, players); emoji only inside chat message text
- `game/src/net.js` — live multiplayer connector (`connectLive`, token + ws path); the page imports it when served from the server
- `server/` — Restless multiplayer server (port 4780) + its README
- `package.json` — `{name: "living-talk", version: "0.1.0", private: true}`; `npm start` runs the server, one dependency (`ws`); `npm run static` serves the game folder with bots only
- `docs/` — game design, spec, notes, UI integration guide

## Status
- [x] Workspace created
- [x] Game concept locked — multiplayer talking / social
- [x] 3D prototype — Three.js town, variants, live chat + wave
- [x] Character creation — Male / Female, 8 skins, 8 hair styles + colours, 10 tops, 8 bottoms, 5 hats, face, body + height, accessories; 9 presets; side-by-side live preview
- [x] Real multiplayer server — Restless Protocol, live `town`, verified with 2 clients
- [x] Complete package — 4-lane swarm: modular town / characters / SVG UI icons / net + packaging, integrated into `game/index.html`, full check green (see GOAL.md)
- [x] Hands & gestures — real low-poly hands + 8 gestures (keys 1–8), verified live in a real browser (wave / thumbs-up / heart / dance all readable)
- [x] Low-memory, no-backend pass — only name + look stored (314 bytes, localStorage); verified on a plain static server
- [x] Pushed to GitHub — public `GeltraxGT/Living-talk`, self-contained: a fresh clone runs with `npm install` + `npm start`
- [ ] Live demo / deploy (GitHub Pages workflow prepared in `.github/workflows/pages.yml`; Pages not yet turned on — bots only there, live players still need the Node server somewhere)

## Notes
- Name as given: "Livign talk" — taken as **Living Talk**.
- Repo: public `GeltraxGT/Living-talk` — https://github.com/GeltraxGT/Living-talk
