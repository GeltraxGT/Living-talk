// Living Talk — live multiplayer connector (Restless Protocol).
//
// Thin wrapper around @restless/client for the game page. It connects to
// the Living Talk server, subscribes to the live "town" query, and hands
// the caller a small handle: { live, myId, doIt, close, isLive }.
//
// It works when the page is served by server.mjs, whose import map maps
// "@restless/client" to /vendor/client/src/index.js. Opened as a file
// (file://) or without the server, connectLive() rejects — the caller
// falls back to bots. No other imports.
//
// Wire protocol (unchanged): ws /restless, token "living-talk",
// live query "town", actions join/setLook/move/heartbeat/say/react/wave/setTopic.

export const TOKEN = 'living-talk';
export const WS_PATH = '/restless';

/**
 * Connect to the live town.
 *
 * @param {object} opts
 * @param {(town: object) => void} [opts.onTown]   called on every town snapshot/diff
 * @param {(status: 'connecting'|'live'|'offline') => void} [opts.onStatus]
 * @param {(err: Error) => void} [opts.onError]    called when the connection fails
 * @returns {Promise<{live: object, myId: string|null, doIt: Function, close: Function, isLive: Function}>}
 * @throws when the server can't be reached (caller falls back to bots)
 */
export async function connectLive({ onTown, onStatus, onError } = {}) {
  const report = (status) => {
    try { onStatus?.(status); } catch { /* status display must never break the game */ }
  };

  report('connecting');

  // No server, no live town: file:// has no host, and there is no import
  // map for @restless/client outside the served page. Reject fast so the
  // caller can fall back to bots instead of hanging on a bad socket.
  if (typeof location === 'undefined' || location.protocol === 'file:' || !location.host) {
    const err = new Error('no live server — open the game from http://localhost:4780 (node server/server.mjs)');
    report('offline');
    onError?.(err);
    throw err;
  }

  let client;
  try {
    const { RestlessClient } = await import('@restless/client');
    client = new RestlessClient(`ws://${location.host}${WS_PATH}`, { token: TOKEN });
    await client.connect();
  } catch (err) {
    report('offline');
    onError?.(err);
    throw err;
  }

  client.live('town', {}, (town) => {
    try { onTown?.(town); } catch { /* a bad town handler must not kill the socket */ }
  });
  report('live');

  let closed = false;
  const handle = {
    live: client,
    myId: null,
    async doIt(name, args) {
      const res = await client.doIt(name, args);
      // Remember our own player id from the join reply, so the caller
      // can read handle.myId instead of tracking it separately.
      if (name === 'join' && res?.player?.id) handle.myId = res.player.id;
      return res;
    },
    close() {
      closed = true;
      try { client.close(); } catch { /* already gone */ }
      report('offline');
    },
    isLive() { return !closed; },
  };
  return handle;
}
