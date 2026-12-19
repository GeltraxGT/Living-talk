/**
 * @restless/server — live queries + actions over one WebSocket.
 *
 *   const server = createRestlessServer({ auth: (token) => users[token] ?? null });
 *   server.live("tasks", (args, ctx) => db.tasksFor(ctx.user));
 *   server.action("createTask", (args, ctx) => { ...; return task; });
 *   const { port, close } = await server.listen(8080);
 *
 * Semantics (see CONTRACT.md / protocol pkg):
 * - subscribe -> snapshot; after every successful action and on
 *   publish(), live queries are recomputed and only the diff is sent.
 * - Per-session monotonically increasing `seq` on welcome/snapshot/
 *   diff/ack. Sessions survive disconnects: hello with
 *   sessionId+lastSeq replays buffered frames from a bounded ring
 *   buffer (default 1000), or reports resumed:false so the client
 *   re-subscribes for fresh snapshots.
 * - Action idempotency keys are deduped (bounded cache, default
 *   1000): a duplicate returns the original result without re-running
 *   the handler. Scope is user-id (when auth provides one) + action
 *   name + key, so a resend after a lost session still dedupes for
 *   authenticated users; anonymous dedupe is per-session.
 * - Backpressure: if a socket's bufferedAmount exceeds the threshold
 *   (default 1 MiB), diffs for that socket are coalesced — only the
 *   latest state per subscription is kept, and one diff (from the
 *   last state actually sent) goes out when the socket drains or
 *   after `coalesceMaxMs`. Never an unbounded queue. Sockets past
 *   the hard cap (default 16 MiB) are closed (1013); the session is
 *   retained so the client can resume.
 */
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { PROTOCOL_VERSION, RestlessError, clone, deepEqual, diff, parseClientFrame, } from "./restless-protocol.mjs";
export { RestlessError } from "./restless-protocol.mjs";
const DEFAULT_PATH = "/restless";
export class RestlessServer {
    liveHandlers = new Map();
    actionHandlers = new Map();
    sessions = new Map();
    idempotency = new Map();
    wss = null;
    httpServer = null;
    attachedTo = new WeakSet();
    closed = false;
    authFn;
    resumeBufferSize;
    idempotencyCacheSize;
    sessionTtlMs;
    backpressureBytes;
    hardBackpressureBytes;
    coalesceMaxMs;
    defaultPath;
    constructor(options = {}) {
        this.authFn = options.auth;
        this.resumeBufferSize = options.resumeBufferSize ?? 1000;
        this.idempotencyCacheSize = options.idempotencyCacheSize ?? 1000;
        this.sessionTtlMs = options.sessionTtlMs ?? 10 * 60 * 1000;
        this.backpressureBytes = options.backpressureBytes ?? 1024 * 1024;
        this.hardBackpressureBytes = options.hardBackpressureBytes ?? 16 * 1024 * 1024;
        this.coalesceMaxMs = options.coalesceMaxMs ?? 1000;
        this.defaultPath = options.path ?? DEFAULT_PATH;
    }
    /* ---------------- registration ---------------- */
    live(name, fn, opts = {}) {
        if (this.liveHandlers.has(name))
            throw new Error(`live query "${name}" already registered`);
        this.liveHandlers.set(name, { fn: fn, authorize: opts.authorize });
        return this;
    }
    action(name, fn, opts = {}) {
        if (this.actionHandlers.has(name))
            throw new Error(`action "${name}" already registered`);
        this.actionHandlers.set(name, { fn: fn, authorize: opts.authorize });
        return this;
    }
    hasLive(name) {
        return this.liveHandlers.has(name);
    }
    hasAction(name) {
        return this.actionHandlers.has(name);
    }
    liveNames() {
        return [...this.liveHandlers.keys()];
    }
    actionNames() {
        return [...this.actionHandlers.keys()];
    }
    /* ---------------- programmatic access (bridge etc.) ---------------- */
    /** Run a live query directly (authorize still enforced). */
    async query(name, args = {}, ctx = { user: null, sessionId: "programmatic" }) {
        const handler = this.liveHandlers.get(name);
        if (!handler)
            throw new RestlessError("not_found", `unknown live query "${name}"`);
        await this.checkAuthorize(handler, ctx, args);
        return clone((await handler.fn(clone(args), ctx)) ?? null);
    }
    /**
     * Run an action directly (authorize + optional idempotency dedupe
     * enforced), then publish diffs to live subscribers.
     */
    async runAction(name, args = {}, ctx = { user: null, sessionId: "programmatic" }, idempotencyKey) {
        const result = await this.executeAction(name, args, ctx, idempotencyKey);
        await this.publish();
        return result;
    }
    /* ---------------- publish ---------------- */
    /**
     * Recompute live subscriptions and send diffs where state changed.
     * With no argument, all queries; with a query name, only that one;
     * with args, only subscriptions whose args deep-equal them.
     */
    async publish(query, args) {
        const jobs = [];
        for (const session of this.sessions.values()) {
            for (const sub of session.subscriptions.values()) {
                if (query !== undefined && sub.query !== query)
                    continue;
                if (args !== undefined && !deepEqual(sub.args, args))
                    continue;
                jobs.push(this.recompute(session, sub));
            }
        }
        await Promise.all(jobs);
    }
    recompute(session, sub) {
        sub.chain = sub.chain.then(() => this.recomputeNow(session, sub));
        return sub.chain;
    }
    async recomputeNow(session, sub) {
        const handler = this.liveHandlers.get(sub.query);
        if (!handler)
            return;
        let data;
        try {
            data = clone((await handler.fn(clone(sub.args), { user: session.user, sessionId: session.id })) ?? null);
        }
        catch {
            // A failing live query keeps its last state; the next publish
            // or action retries. Never take down the publisher.
            return;
        }
        // Subscription may have been removed while awaiting.
        if (session.subscriptions.get(sub.id) !== sub)
            return;
        sub.latest = data;
        sub.hasLatest = true;
        this.deliverDiff(session, sub);
    }
    /** Send (or coalesce / buffer) the diff from lastSent to latest. */
    deliverDiff(session, sub) {
        if (!sub.hasLatest)
            return;
        if (sub.hasSent && deepEqual(sub.lastSent, sub.latest)) {
            sub.hasPending = false;
            return;
        }
        const socket = session.socket;
        if (socket && socket.readyState === WebSocket.OPEN) {
            if (socket.bufferedAmount > this.hardBackpressureBytes) {
                // Hopelessly behind: drop the socket, keep the session.
                // The diff is buffered below via the disconnected path on
                // the next recompute; mark pending so resume replay covers
                // it by recomputing against lastSent at hello time.
                sub.pending = sub.latest;
                sub.hasPending = true;
                sub.pendingSince = Date.now();
                try {
                    socket.close(1013, "backpressure");
                }
                catch { /* ignore */ }
                return;
            }
            if (socket.bufferedAmount > this.backpressureBytes) {
                if (!sub.hasPending)
                    sub.pendingSince = Date.now();
                sub.pending = sub.latest;
                sub.hasPending = true;
                this.scheduleCoalesceFlush(session);
                return;
            }
        }
        this.sendDiffNow(session, sub);
    }
    sendDiffNow(session, sub) {
        const target = sub.hasLatest ? sub.latest : sub.pending;
        sub.hasPending = false;
        if (sub.hasSent && deepEqual(sub.lastSent, target))
            return;
        const patch = sub.hasSent ? diff(sub.lastSent, target) : diff(undefined, target);
        const frame = { type: "diff", id: sub.id, seq: ++session.seq, patch };
        sub.lastSent = clone(target);
        sub.hasSent = true;
        this.bufferFrame(session, frame);
        this.sendRaw(session, frame);
    }
    scheduleCoalesceFlush(session) {
        if (session.coalesceTimer)
            return;
        const tick = () => {
            session.coalesceTimer = null;
            const socket = session.socket;
            if (!socket || socket.readyState !== WebSocket.OPEN)
                return;
            let stillPending = false;
            for (const sub of session.subscriptions.values()) {
                if (!sub.hasPending)
                    continue;
                const waited = Date.now() - sub.pendingSince;
                if (socket.bufferedAmount <= this.backpressureBytes || waited >= this.coalesceMaxMs) {
                    this.sendDiffNow(session, sub);
                }
                else {
                    stillPending = true;
                }
            }
            if (stillPending) {
                session.coalesceTimer = setTimeout(tick, 10);
                session.coalesceTimer.unref?.();
            }
        };
        session.coalesceTimer = setTimeout(tick, 10);
        session.coalesceTimer.unref?.();
    }
    /* ---------------- transport ---------------- */
    /** Attach the WebSocket upgrade handler to an existing http server. */
    attach(httpServer, path = this.defaultPath) {
        if (!this.wss) {
            this.wss = new WebSocketServer({ noServer: true });
            this.wss.on("connection", (socket) => this.onConnection(socket));
        }
        if (this.attachedTo.has(httpServer))
            return this;
        this.attachedTo.add(httpServer);
        const wss = this.wss;
        httpServer.on("upgrade", (req, socket, head) => {
            let pathname;
            try {
                pathname = new URL(req.url ?? "/", "http://localhost").pathname;
            }
            catch {
                return;
            }
            if (pathname !== path)
                return; // not ours; leave for other handlers
            wss.handleUpgrade(req, socket, head, (ws) => {
                wss.emit("connection", ws, req);
            });
        });
        return this;
    }
    /** Start a standalone http+WS server. Port 0 picks a free port. */
    async listen(port, host) {
        const httpServer = createServer((_req, res) => {
            res.writeHead(404, { "content-type": "text/plain" });
            res.end("restless: websocket endpoint is " + this.defaultPath + "\n");
        });
        this.httpServer = httpServer;
        this.attach(httpServer);
        await new Promise((resolve, reject) => {
            httpServer.once("error", reject);
            if (host)
                httpServer.listen(port, host, resolve);
            else
                httpServer.listen(port, resolve);
        });
        const address = httpServer.address();
        const actualPort = typeof address === "object" && address ? address.port : port;
        return { port: actualPort, close: () => this.close() };
    }
    async close() {
        if (this.closed)
            return;
        this.closed = true;
        for (const session of this.sessions.values()) {
            if (session.coalesceTimer)
                clearTimeout(session.coalesceTimer);
            if (session.expiryTimer)
                clearTimeout(session.expiryTimer);
            try {
                session.socket?.close(1001, "server closing");
            }
            catch { /* ignore */ }
        }
        this.sessions.clear();
        if (this.wss) {
            const wss = this.wss;
            this.wss = null;
            await new Promise((resolve) => wss.close(() => resolve()));
        }
        if (this.httpServer) {
            const hs = this.httpServer;
            this.httpServer = null;
            await new Promise((resolve) => hs.close(() => resolve()));
        }
    }
    /* ---------------- connection handling ---------------- */
    onConnection(socket) {
        let session = null;
        let helloDone = false;
        // Frames on one connection are handled strictly in arrival order,
        // so pipelined actions cannot overtake each other.
        let chain = Promise.resolve();
        socket.on("message", (raw) => {
            chain = chain.then(async () => {
                let frame;
                try {
                    frame = parseClientFrame(JSON.parse(raw.toString()));
                }
                catch (e) {
                    this.sendSocketError(socket, undefined, e);
                    return;
                }
                try {
                    if (frame.type === "hello") {
                        if (helloDone)
                            throw new RestlessError("bad_request", "duplicate hello");
                        session = await this.handleHello(socket, frame);
                        helloDone = session !== null;
                        return;
                    }
                    if (!helloDone || !session) {
                        throw new RestlessError("bad_request", "hello required before other frames");
                    }
                    await this.handleFrame(session, frame);
                }
                catch (e) {
                    const id = "id" in frame ? frame.id : undefined;
                    if (session)
                        this.sendError(session, id, e);
                    else
                        this.sendSocketError(socket, id, e);
                }
            });
        });
        socket.on("close", () => {
            if (session && session.socket === socket) {
                session.socket = null;
                this.scheduleExpiry(session);
            }
        });
        socket.on("error", () => { });
    }
    async handleHello(socket, frame) {
        if (frame.protocol !== PROTOCOL_VERSION) {
            this.sendSocketError(socket, undefined, new RestlessError("version", `unsupported protocol ${frame.protocol}, server speaks ${PROTOCOL_VERSION}`));
            try {
                socket.close(4406, "protocol version");
            }
            catch { /* ignore */ }
            return null;
        }
        let user = null;
        if (this.authFn) {
            try {
                user = await this.authFn(frame.token);
            }
            catch {
                user = null;
            }
            if (user === null || user === undefined || user === false) {
                this.sendSocketError(socket, undefined, new RestlessError("unauthorized", "invalid or missing token"));
                try {
                    socket.close(4401, "unauthorized");
                }
                catch { /* ignore */ }
                return null;
            }
        }
        // Resume?
        let session;
        let resumed = false;
        if (frame.sessionId && typeof frame.lastSeq === "number") {
            const existing = this.sessions.get(frame.sessionId);
            if (existing && frame.lastSeq <= existing.seq) {
                const oldest = existing.buffer.length > 0 ? existing.buffer[0].seq : existing.seq + 1;
                if (frame.lastSeq >= oldest - 1) {
                    session = existing;
                    resumed = true;
                }
            }
        }
        if (!session) {
            // Fresh session (also when resume was impossible: client
            // re-subscribes and gets fresh snapshots).
            session = {
                id: randomUUID(),
                user,
                seq: 0,
                buffer: [],
                subscriptions: new Map(),
                socket: null,
                coalesceTimer: null,
                expiryTimer: null,
            };
            this.sessions.set(session.id, session);
        }
        if (session.expiryTimer) {
            clearTimeout(session.expiryTimer);
            session.expiryTimer = null;
        }
        if (session.socket && session.socket !== socket && session.socket.readyState === WebSocket.OPEN) {
            try {
                session.socket.close(4409, "session resumed elsewhere");
            }
            catch { /* ignore */ }
        }
        session.user = user;
        if (resumed) {
            // Flush coalesced-but-unsent diffs into the ring buffer first
            // (socket not yet attached, so they are buffered, not sent),
            // so welcome.seq covers them and replay includes them in order.
            session.socket = null;
            for (const sub of session.subscriptions.values()) {
                if (sub.hasPending)
                    this.sendDiffNow(session, sub);
            }
        }
        session.socket = socket;
        const welcome = {
            type: "welcome",
            sessionId: session.id,
            seq: session.seq,
            resumed,
        };
        socket.send(JSON.stringify(welcome));
        if (resumed && typeof frame.lastSeq === "number") {
            for (const buffered of session.buffer) {
                if (buffered.seq > frame.lastSeq) {
                    socket.send(JSON.stringify(buffered));
                }
            }
        }
        return session;
    }
    async handleFrame(session, frame) {
        switch (frame.type) {
            case "ping": {
                this.sendRaw(session, { type: "pong", t: frame.t });
                return;
            }
            case "subscribe": {
                const handler = this.liveHandlers.get(frame.query);
                if (!handler)
                    throw new RestlessError("not_found", `unknown live query "${frame.query}"`);
                const ctx = { user: session.user, sessionId: session.id };
                await this.checkAuthorize(handler, ctx, frame.args);
                const data = clone((await handler.fn(clone(frame.args ?? {}), ctx)) ?? null);
                const sub = {
                    id: frame.id,
                    query: frame.query,
                    args: clone(frame.args ?? {}),
                    latest: data,
                    hasLatest: true,
                    lastSent: clone(data),
                    hasSent: true,
                    pending: undefined,
                    hasPending: false,
                    pendingSince: 0,
                    chain: Promise.resolve(),
                };
                session.subscriptions.set(frame.id, sub);
                const snapshot = {
                    type: "snapshot",
                    id: frame.id,
                    query: frame.query,
                    args: clone(frame.args ?? {}),
                    data: clone(data),
                    seq: ++session.seq,
                };
                this.bufferFrame(session, snapshot);
                this.sendRaw(session, snapshot);
                return;
            }
            case "unsubscribe": {
                session.subscriptions.delete(frame.id);
                return;
            }
            case "action": {
                const ctx = { user: session.user, sessionId: session.id };
                let result;
                try {
                    result = await this.executeAction(frame.name, frame.args ?? {}, ctx, frame.idempotencyKey);
                }
                catch (e) {
                    this.sendError(session, frame.id, e);
                    return;
                }
                // Diffs before ack: by the time the actor's promise resolves,
                // its replica already reflects the action.
                await this.publish();
                const ack = { type: "ack", id: frame.id, result: clone(result), seq: ++session.seq };
                this.bufferFrame(session, ack);
                this.sendRaw(session, ack);
                return;
            }
            case "hello":
                throw new RestlessError("bad_request", "duplicate hello");
        }
    }
    async checkAuthorize(handler, ctx, args) {
        if (!handler.authorize)
            return;
        let ok;
        try {
            ok = await handler.authorize(ctx, clone(args ?? {}));
        }
        catch (e) {
            if (e instanceof RestlessError)
                throw e;
            throw new RestlessError("forbidden", e instanceof Error ? e.message : "forbidden");
        }
        if (!ok)
            throw new RestlessError("forbidden", "not allowed");
    }
    idempotencyScope(ctx, name, key) {
        const user = ctx.user;
        const userId = user && typeof user === "object" && (user.id !== undefined || user.sub !== undefined)
            ? String(user.id ?? user.sub)
            : ctx.sessionId;
        return `${userId}\n${name}\n${key}`;
    }
    async executeAction(name, args, ctx, idempotencyKey) {
        const handler = this.actionHandlers.get(name);
        if (!handler)
            throw new RestlessError("not_found", `unknown action "${name}"`);
        await this.checkAuthorize(handler, ctx, args);
        const run = async () => {
            try {
                return clone((await handler.fn(clone(args ?? {}), ctx)) ?? null);
            }
            catch (e) {
                if (e instanceof RestlessError)
                    throw e;
                throw new RestlessError("internal", e instanceof Error ? e.message : "action failed");
            }
        };
        if (!idempotencyKey)
            return run();
        const scope = this.idempotencyScope(ctx, name, idempotencyKey);
        const existing = this.idempotency.get(scope);
        if (existing) {
            // Duplicate (settled or still in flight): original result,
            // handler not re-run.
            return clone(await existing.promise);
        }
        const entry = { promise: run(), settled: false };
        this.idempotency.set(scope, entry);
        // Bounded cache: evict oldest first.
        while (this.idempotency.size > this.idempotencyCacheSize) {
            const oldest = this.idempotency.keys().next().value;
            this.idempotency.delete(oldest);
        }
        try {
            entry.result = await entry.promise;
            entry.settled = true;
            return clone(entry.result);
        }
        catch (e) {
            // Failures are not cached: a retry with the same key may succeed.
            if (this.idempotency.get(scope) === entry)
                this.idempotency.delete(scope);
            throw e;
        }
    }
    /* ---------------- sending helpers ---------------- */
    bufferFrame(session, frame) {
        session.buffer.push(frame);
        while (session.buffer.length > this.resumeBufferSize)
            session.buffer.shift();
    }
    sendRaw(session, frame) {
        const socket = session.socket;
        if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify(frame));
        }
        // Disconnected: data frames are already in the ring buffer for
        // resume replay; error/pong are simply dropped.
    }
    sendError(session, id, e) {
        const frame = e instanceof RestlessError
            ? { type: "error", ...(id !== undefined ? { id } : {}), code: e.code, message: e.message }
            : { type: "error", ...(id !== undefined ? { id } : {}), code: "internal", message: e instanceof Error ? e.message : "internal error" };
        this.sendRaw(session, frame);
    }
    sendSocketError(socket, id, e) {
        const frame = e instanceof RestlessError
            ? { type: "error", ...(id !== undefined ? { id } : {}), code: e.code, message: e.message }
            : { type: "error", ...(id !== undefined ? { id } : {}), code: "internal", message: e instanceof Error ? e.message : "internal error" };
        if (socket.readyState === WebSocket.OPEN)
            socket.send(JSON.stringify(frame));
    }
    scheduleExpiry(session) {
        if (session.expiryTimer)
            clearTimeout(session.expiryTimer);
        session.expiryTimer = setTimeout(() => {
            if (!session.socket)
                this.sessions.delete(session.id);
        }, this.sessionTtlMs);
        session.expiryTimer.unref?.();
    }
}
export function createRestlessServer(options = {}) {
    return new RestlessServer(options);
}
/**
 * Express: `app.use(expressAdapter(server))` — the middleware lazily
 * attaches the upgrade handler to the underlying http server on the
 * first request, then passes through. (Express middleware cannot see
 * upgrade requests, so attaching to `req.socket.server` is the hook.)
 * If you have the http server yourself, `server.attach(httpServer)`
 * is equivalent and more explicit.
 */
export function expressAdapter(server, path) {
    let attached = false;
    return (req, _res, next) => {
        const httpServer = req.socket?.server;
        if (!attached && httpServer) {
            server.attach(httpServer, path);
            attached = true;
        }
        next?.();
    };
}
/**
 * Fastify: `fastify.register(fastifyAdapter(server))` — attaches the
 * upgrade handler to fastify's underlying http server.
 */
export function fastifyAdapter(server, path) {
    return (instance, _opts, done) => {
        server.attach(instance.server, path);
        if (done) {
            done();
            return;
        }
        return Promise.resolve();
    };
}
