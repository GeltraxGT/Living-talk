// Living Talk — UI kit (icons + HUD CSS + DOM helper).
// ES module, no imports. The main game (game/index.html) imports this module
// and injects CSS + replaces emoji UI chrome with these icons.
// Emoji stay ONLY inside user-typed chat message text — never as UI icons.
// See docs/UI-INTEGRATION.md for the wiring steps.

export const ICONS = {
  "chat": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z\"/></svg>",
  "wave": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2\"/><path d=\"M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2\"/><path d=\"M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8\"/><path d=\"M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15\"/></svg>",
  "laugh": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M7.5 9.5a1.5 1.5 0 0 1 3 0\"/><path d=\"M13.5 9.5a1.5 1.5 0 0 1 3 0\"/><path d=\"M8 13.5c1 2.2 2.2 3.2 4 3.2s3-1 4-3.2\"/></svg>",
  "heart": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z\"/></svg>",
  "thumbs-up": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3z\"/><path d=\"M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3\"/></svg>",
  "party": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 4.5 6.2 19.5a1 1 0 0 0 .9 1.5h9.8a1 1 0 0 0 .9-1.5L12 4.5z\"/><circle cx=\"12\" cy=\"3\" r=\"1\"/><path d=\"M8.4 14h7.2\"/><path d=\"M9.8 9.5h4.4\"/><path d=\"M3 6l1.2 1.2M21 6l-1.2 1.2M5 2.5v1.5M19 2.5v1.5\"/></svg>",
  "peace": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 12V3\"/><path d=\"M12 12l-4.6 5.2\"/><path d=\"M12 12l4.6 5.2\"/></svg>",
  "point": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 3.5 11 20.5l2.4-7.4 7.4-2.4L4 3.5z\"/><path d=\"M4 3.5 13.4 13.1\"/></svg>",
  "clap": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 12.5V7a1.5 1.5 0 0 1 3 0v4.5\"/><path d=\"M10 11.5V5.5a1.5 1.5 0 0 1 3 0V12\"/><path d=\"M13 12V7.5a1.5 1.5 0 0 1 3 0V13\"/><path d=\"M7 12.5a5 5 0 0 0 5 5h1a5 5 0 0 0 5-5v-1\"/><path d=\"M3.5 8.5 5 10M20.5 8.5 19 10\"/></svg>",
  "dance": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"5\" r=\"2\"/><path d=\"M12 8.5V14\"/><path d=\"M12 10 8.5 7.5\"/><path d=\"M12 10l4 1.5\"/><path d=\"M12 14 9 18.5 7.5 21\"/><path d=\"M12 14l3 3.5L17 21\"/></svg>",
  "shrug": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"7\" r=\"2.2\"/><path d=\"M12 9.8v5\"/><path d=\"M8.5 11.5 4.8 13.6\"/><path d=\"M15.5 11.5l3.7 2.1\"/><path d=\"M4.8 13.6 3.2 12.2M19.2 13.6l1.6-1.4\"/><path d=\"M12 14.8 9.2 19l-1.2 2.5\"/><path d=\"M12 14.8l2.8 4.2L16 21.5\"/></svg>",
  "topic": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/><path d=\"M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z\"/></svg>",
  "players": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M23 21v-2a4 4 0 0 0-3-3.87\"/><path d=\"M16 3.13a4 4 0 0 1 0 7.75\"/></svg>",
  "spot-fountain": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 2.5c.7 1.1.7 2.2 0 3.3-.7-1.1-.7-2.2 0-3.3z\"/><path d=\"M8 8h8\"/><path d=\"M10 8v2.5M14 8v2.5\"/><path d=\"M6 13h12\"/><path d=\"M8 13v2M16 13v2\"/><path d=\"M4 19c0-2 3.6-3.5 8-3.5S20 17 20 19\"/><path d=\"M4 19h16\"/></svg>",
  "spot-park": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"5\"/><path d=\"M12 13v8\"/><path d=\"M8.5 21h7\"/></svg>",
  "spot-cafe": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M18 8h1a4 4 0 0 1 0 8h-1\"/><path d=\"M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z\"/><path d=\"M6 1v3M10 1v3M14 1v3\"/></svg>",
  "settings": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1\"/></svg>",
  "male": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"10\" cy=\"14\" r=\"6\"/><path d=\"M14.5 9.5 20 4\"/><path d=\"M15 4h5v5\"/></svg>",
  "female": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"9\" r=\"6\"/><path d=\"M12 15v7\"/><path d=\"M8.5 18.5h7\"/></svg>",
  "send": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M22 2 11 13\"/><path d=\"M22 2 15 22l-4-9-9-4 20-7z\"/></svg>",
  "close": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M18 6 6 18\"/><path d=\"M6 6l12 12\"/></svg>",
  "spin": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M23 4v6h-6\"/><path d=\"M1 20v-6h6\"/><path d=\"M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15\"/></svg>",
  "run": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"15\" cy=\"4\" r=\"1.8\"/><path d=\"M14.5 7.5 12 11l3 2\"/><path d=\"M13 9l3.5-1\"/><path d=\"M11 12l-4 1\"/><path d=\"M15 13l4 2 1 5\"/><path d=\"M15 13l-4 4-2 4\"/></svg>",
  "enter": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 12h14\"/><path d=\"M12 5l7 7-7 7\"/></svg>"
};

// Reaction emoji -> icon name, for the floating reaction overlay and the
// reaction bar. The chat log keeps the emoji inside message text (user content).
export const REACTION_ICONS = {
  "\u{1F44B}": "wave",
  "\u{1F602}": "laugh",
  "\u2764\uFE0F": "heart",
  "\u{1F44D}": "thumbs-up",
  "\u{1F389}": "party",
  "\u{1F300}": "spin"
};

// Hangout-spot name -> icon name.
export const SPOT_ICONS = {
  Fountain: "spot-fountain",
  Park: "spot-park",
  "Caf\u00e9 corner": "spot-cafe"
};

/** Return the inline SVG string for an icon, sized to `size` px (default 20). */
export function icon(name, size = 20) {
  const svg = ICONS[name];
  if (!svg) return "";
  return svg
    .replace('width="24" height="24"', `width="${size}" height="${size}"`)
    .replace("<svg ", `<svg class="lt-icon" `);
}

/** Polished HUD CSS. Inject once: a <style> element with this text, or append
 *  it to the page stylesheet. Class names it styles are documented in
 *  docs/UI-INTEGRATION.md. */
export const CSS = "/* Living Talk HUD polish \u2014 injected by game/index.html (see docs/UI-INTEGRATION.md).\n   Warm paper/cream panels, forest-green accent. No gradients, no glassmorphism. */\n.lt-icon { display: inline-block; vertical-align: middle; flex: none; }\n.lt-icon-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }\n#reacts button { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; font-size: 13px; color: #143e32; }\n#reacts button:hover { background: #eef6ee; border-color: #143e32; }\n#reacts button:active { background: #dcebd6; }\n#reacts button:focus-visible, #chat button.send:focus-visible, #topic button:focus-visible,\n.variants button:focus-visible, .row button:focus-visible, #enter:focus-visible { outline: 2px solid #143e32; outline-offset: 2px; }\n#chat button.send { display: inline-flex; align-items: center; gap: 6px; }\n#chat button.send .lt-icon { color: #fff; }\n#newTopic { display: inline-flex; align-items: center; gap: 6px; }\n.spot-list { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }\n.spot-list .lt-spot { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #143e32; }\n.spot-list .lt-spot .lt-icon { color: #2e7a4a; }\n.spot-list .lt-spot.active { font-weight: 700; }\n#spot .lt-icon { color: #2e7a4a; margin-right: 6px; }\n#players .lt-players-head { display: flex; align-items: center; gap: 6px; }\n#players .lt-players-head .lt-icon { color: #143e32; }\n#prompt { display: none; align-items: center; gap: 8px; }\n#prompt.show { display: inline-flex; }\n#prompt .lt-icon { color: #143e32; }\n#hint .lt-hint-row { display: flex; align-items: center; gap: 6px; margin: 2px 0; }\n#hint .lt-icon { color: #555; }\n#cgender button { display: inline-flex; align-items: center; gap: 6px; }\n#cgender button.on .lt-icon { color: #fff; }\n#enter { display: flex; align-items: center; justify-content: center; gap: 8px; }\n#enter .lt-icon { color: #fff; }\n#gestures button { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; font-size: 13px; color: #143e32; }\n#gestures button:hover { background: #eef6ee; border-color: #143e32; }\n#gestures button:active { background: #dcebd6; }\n#gestures button:focus-visible, #cgestures button:focus-visible { outline: 2px solid #143e32; outline-offset: 2px; }\n#reacts button .key, #gestures button .key, #cgestures button .key { font-size: 11px; color: #888; border: 1px solid #ddd; border-radius: 4px; padding: 0 4px; line-height: 1.5; }\n#cgestures button { display: inline-flex; align-items: center; gap: 6px; }";

/** Create an element: el("button", "lt-icon-btn", icon("wave", 18) + " Wave"). */
export function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}
