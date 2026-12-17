# UI Integration — Living Talk

How the coordinator wires the icon kit (`game/src/ui.js` + `game/assets/icons/`)
into `game/index.html`. **Do not edit any other file.** No browser run is needed
for this step; verify by loading the page and checking the HUD visually.

## 1. What this lane delivered

| File | Contents |
|---|---|
| `game/src/ui.js` | ES module, no imports. Exports `ICONS`, `REACTION_ICONS`, `SPOT_ICONS`, `icon(name, size)`, `CSS`, `el(tag, cls, html)`. |
| `game/assets/icons/*.svg` | 19 standalone SVG files, one per icon. Every file is valid XML, 24×24 viewBox, `stroke="currentColor"`, `stroke-width="2"`, round caps/joins, no fills except where noted. **No emoji in any file.** |
| `docs/UI-INTEGRATION.md` | This file. |

### Icon inventory

| File | Meaning / use |
|---|---|
| `chat.svg` | Speech bubble — chat panel heading / chat affordance |
| `wave.svg` | Waving hand — Wave reaction, wave prompt |
| `laugh.svg` | Laughing face — Laugh reaction |
| `heart.svg` | Heart — Love reaction |
| `thumbs-up.svg` | Thumbs up — Like reaction |
| `party.svg` | Party hat + confetti — Cheer reaction |
| `topic.svg` | Lightbulb — "New topic" button |
| `players.svg` | Two people — "In the town" players heading |
| `spot-fountain.svg` | Fountain — Fountain hangout spot |
| `spot-park.svg` | Tree — Park hangout spot |
| `spot-cafe.svg` | Coffee cup — Café corner hangout spot |
| `settings.svg` | Gear — future settings / change-look button (top-left panel) |
| `male.svg` | Mars symbol — Male gender button (creation screen) |
| `female.svg` | Venus symbol — Female gender button (creation screen) |
| `send.svg` | Paper plane — chat Send button |
| `close.svg` | X — close/dismiss buttons (creation overlay, future dialogs) |
| `spin.svg` | Circular arrow — Spin action (Q) / spin reaction |
| `run.svg` | Running figure — Run hint (Shift) in the controls hint |
| `enter.svg` | Right arrow — "Enter the town" button |

## 2. Import + inject CSS

At the top of the existing `<script type="module">` in `game/index.html`, add:

```js
import { ICONS, REACTION_ICONS, SPOT_ICONS, icon, CSS, el } from './src/ui.js';
```

Inject the CSS once, before any HUD is built (top of the module script):

```js
const style = document.createElement('style');
style.textContent = CSS;
document.head.appendChild(style);
```

`CSS` is a plain string (chosen over a class-name object so the coordinator only
has to inject one string). It styles `.lt-icon`, the reaction buttons, the send
button, the spot list, the wave prompt, the gender buttons, the Enter button,
and focus-visible outlines. It assumes the existing warm paper/cream panels
(`#fffdf8`), forest-green accent (`#143e32`), 12px radius, `system-ui` font —
it does not change colours, only polishes spacing, alignment, hover and focus
states. No gradients, no glassmorphism, no AI-purple.

## 3. Reaction bar (`#reacts`)

Current markup (emoji buttons):

```html
<button data-r="👋" title="Wave">👋</button>
```

Replace with icon + accessible label. Keep `data-r` values **unchanged** — the
reaction protocol and the `react()` log lines still key off the emoji string.
Only the visible chrome changes:

```html
<div id="reacts">
  <button data-r="👋" title="Wave" aria-label="Wave">…icon('wave', 18)… <span>Wave</span></button>
  <button data-r="😂" title="Laugh" aria-label="Laugh">…icon('laugh', 18)… <span>Laugh</span></button>
  <button data-r="❤️" title="Love" aria-label="Love">…icon('heart', 18)… <span>Love</span></button>
  <button data-r="👍" title="Like" aria-label="Like">…icon('thumbs-up', 18)… <span>Like</span></button>
  <button data-r="🎉" title="Cheer" aria-label="Cheer">…icon('party', 18)… <span>Cheer</span></button>
</div>
```

Build them in JS (preferred — keeps the HTML clean):

```js
const REACTS = [
  ['👋', 'wave', 'Wave'], ['😂', 'laugh', 'Laugh'], ['❤️', 'heart', 'Love'],
  ['👍', 'thumbs-up', 'Like'], ['🎉', 'party', 'Cheer'],
];
const reactsEl = document.getElementById('reacts');
reactsEl.innerHTML = '';
for (const [emoji, ic, label] of REACTS) {
  const b = el('button', 'lt-icon-btn', icon(ic, 18) + `<span>${label}</span>`);
  b.dataset.r = emoji; b.title = label; b.setAttribute('aria-label', label);
  b.onclick = () => { /* existing handler body, unchanged */ };
  reactsEl.appendChild(b);
}
```

## 4. Floating reaction overlay (`.float-emoji`)

`react()` currently sets `p.emoji.textContent = emoji` on a `.float-emoji` div.
Swap the emoji for the matching icon so the floating reaction above a
character's head is an SVG, not an emoji:

```js
// in react(p, emoji):
p.emoji.innerHTML = icon(REACTION_ICONS[emoji] || 'heart', 30);
```

`REACTION_ICONS` maps `👋 → wave`, `😂 → laugh`, `❤️ → heart`, `👍 → thumbs-up`,
`🎉 → party`, `🌀 → spin`. The emoji string still travels over the wire and
still appears in the chat log line (`reacted 👋`) — that is chat message text,
which is allowed to contain emoji. Only the floating overlay becomes an icon.

## 5. Hangout spots (`#players` panel + `#spot`)

Current markup:

```html
<div style="margin-top:8px">Hangout spots:<br>⛲ Fountain · 🌳 Park · ☕ Café corner</div>
<div id="spot"></div>
```

Replace with an icon list (add the `spot-list` class; CSS handles layout and
the green icon colour). Mark the spot the player is currently at with
`.active`:

```html
<div class="spot-list" id="spotList">
  <span class="lt-spot" data-spot="Fountain">…icon('spot-fountain', 18)… Fountain</span>
  <span class="lt-spot" data-spot="Park">…icon('spot-park', 18)… Park</span>
  <span class="lt-spot" data-spot="Café corner">…icon('spot-cafe', 18)… Café corner</span>
</div>
<div id="spot"></div>
```

Build from `SPOTS` + `SPOT_ICONS` in JS if preferred — `SPOT_ICONS` maps
`Fountain → spot-fountain`, `Park → spot-park`, `Café corner → spot-cafe`.

Current-spot line (`#spot`, set every frame in `animate()`):

```js
// before:
document.getElementById('spot').textContent =
  spot ? `${spot.icon} You're at the ${spot.name} — a good place to hang out` : '';
// after:
document.getElementById('spot').innerHTML = spot
  ? icon(SPOT_ICONS[spot.name], 18) + `You're at the ${spot.name} — a good place to hang out`
  : '';
```

And remove the `icon: '⛲' / '🌳' / '☕'` fields from the `SPOTS` array — the
spot name is the only key now (`SPOT_ICONS` does the mapping). The
`pickTarget()` bot-wander code uses `SPOTS` names/coordinates only, so it is
unaffected.

## 6. Character-creation overlay (`#create`)

### Gender buttons (`#cgender`)

```html
<!-- before -->
<button data-v="male" class="on">Male</button>
<button data-v="female">Female</button>
<!-- after -->
<button data-v="male" class="on">…icon('male', 18)… Male</button>
<button data-v="female">…icon('female', 18)… Female</button>
```

Keep `data-v` values and the `.on` toggle logic (`bindRow('cgender', 'gender')`)
exactly as-is. The CSS in `ui.js` aligns the icon and turns it white when the
button is `.on`.

### Enter button (`#enter`)

```html
<!-- before -->
<button id="enter">Enter the town →</button>
<!-- after -->
<button id="enter">Enter the town …icon('enter', 18)…</button>
```

The `→` arrow is replaced by the `enter.svg` arrow icon. Keep the `id` and the
click handler unchanged.

### Other creation rows

Skin / hair-colour swatches, hair-style, top, bottom and hat buttons stay
text/swatch-based — no icons needed there. `settings.svg` and `close.svg` are
provided for a future "change look / close" affordance on the town HUD; do not
add that button in this pass unless the coordinator decides to.

## 7. Remaining HUD chrome

| Element | Change |
|---|---|
| `#top` — New topic button (`#newTopic`) | Prepend `icon('topic', 16)` before "New topic". Keep the `id` and handler. |
| `#players` — heading | Wrap "In the town" in a `<span class="lt-players-head">` with `icon('players', 16)` before the text. Keep `#status` and `#plist` untouched. |
| `#chat` — Send button (`.send`) | Replace the text "Send" with `icon('send', 16) + <span>Send</span>`. Keep the form submit handler. |
| `#prompt` — wave prompt | Prepend `icon('wave', 18)`; add class `show` instead of setting `style.display = 'block'` (CSS defines `#prompt.show { display: inline-flex; }`). Keep `#nearName` and the `E` key handler. |
| `#hint` — controls hint | Replace the plain text lines with rows: `icon('run', 14)` next to "Run: Shift", `icon('spin', 14)` next to "Spin: Q", `icon('wave', 14)` next to "Wave: E". Keep the `W A S D` line as text. Optional — text-only hint is acceptable if space is tight, but the icons are provided for it. |

## 8. Emoji rule

- **Never as UI icons:** no emoji in buttons, labels, prompts, spot markers,
  headings, or overlays. Every one of those now has an SVG above.
- **Only inside chat message text:** emoji the user types into `#text`, and
  emoji inside bot/system chat lines in `#log` (e.g. `reacted 👋`, `👋 waved
  at Mara!`) are user-visible message content, not UI chrome — leave them.
  The floating reaction overlay is the exception: it renders as an icon via
  `REACTION_ICONS` (section 4), while its log line keeps the emoji.

## 9. Verification checklist (coordinator)

1. `node --check game/src/ui.js` passes (already verified by this lane).
2. Every `game/assets/icons/*.svg` parses as XML (already verified by this
   lane with Python's `xml.etree`).
3. Load the page: no emoji visible in the reaction bar, spot list, wave
   prompt, gender buttons, Send button, or New topic button.
4. Click a reaction: the floating icon appears above your character and the
   log line still reads `reacted 👋` (emoji in message text is fine).
5. Walk to the Fountain / Park / Café corner: the spot list highlights the
   current spot and `#spot` shows its icon.
6. Open character creation: Male/Female buttons show the Mars/Venus icons;
   "Enter the town" shows the arrow icon.
