/**
 * @restless/protocol — wire format for Restless, protocol version 1.
 *
 * JSON frames over a single WebSocket. Every server *data* frame
 * (welcome / snapshot / diff / ack) carries a monotonically increasing
 * per-session `seq`; error and pong frames do not consume a seq.
 *
 * The diff/patch format is our own JSON-patch-like format (the general
 * idea of shipping structural diffs instead of whole documents is
 * borrowed from CRDT / OT systems; the code here is from scratch).
 */
export const PROTOCOL_VERSION = 1;
export class RestlessError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = "RestlessError";
        this.code = code;
    }
}
/** Deep clone of a JSON-serialisable value. `undefined` stays undefined. */
export function clone(value) {
    if (value === undefined)
        return value;
    return JSON.parse(JSON.stringify(value));
}
/** Structural deep equality for JSON-serialisable values. */
export function deepEqual(a, b) {
    if (a === b)
        return true;
    if (typeof a !== typeof b)
        return false;
    if (a === null || b === null)
        return false;
    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b))
            return false;
        if (a.length !== b.length)
            return false;
        for (let i = 0; i < a.length; i++) {
            if (!deepEqual(a[i], b[i]))
                return false;
        }
        return true;
    }
    if (typeof a === "object") {
        const ao = a;
        const bo = b;
        const aKeys = Object.keys(ao);
        const bKeys = Object.keys(bo);
        if (aKeys.length !== bKeys.length)
            return false;
        for (const k of aKeys) {
            if (!Object.prototype.hasOwnProperty.call(bo, k))
                return false;
            if (!deepEqual(ao[k], bo[k]))
                return false;
        }
        return true;
    }
    return Number.isNaN(a) && Number.isNaN(b);
}
function isPlainObject(v) {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}
/**
 * Compute a patch that turns `a` into `b`:
 * `applyPatch(a, diff(a, b))` deep-equals `b`. Pure; neither input is
 * mutated and values embedded in ops are deep clones.
 *
 * Arrays: common prefix/suffix are trimmed, a same-length middle is
 * diffed element-by-element (so one changed field in one row is one
 * small `set`), anything else becomes a single `splice`.
 */
export function diff(a, b) {
    const ops = [];
    diffInto(a, b, [], ops);
    return ops;
}
function diffInto(a, b, path, ops) {
    if (deepEqual(a, b))
        return;
    if (Array.isArray(a) && Array.isArray(b)) {
        let start = 0;
        const minLen = Math.min(a.length, b.length);
        while (start < minLen && deepEqual(a[start], b[start]))
            start++;
        let endA = a.length;
        let endB = b.length;
        while (endA > start && endB > start && deepEqual(a[endA - 1], b[endB - 1])) {
            endA--;
            endB--;
        }
        const midA = endA - start;
        const midB = endB - start;
        if (midA === midB) {
            for (let i = 0; i < midA; i++) {
                diffInto(a[start + i], b[start + i], [...path, start + i], ops);
            }
        }
        else {
            ops.push({
                op: "splice",
                path: [...path],
                index: start,
                deleteCount: midA,
                items: clone(b.slice(start, endB)),
            });
        }
        return;
    }
    if (isPlainObject(a) && isPlainObject(b)) {
        for (const k of Object.keys(a)) {
            if (!Object.prototype.hasOwnProperty.call(b, k)) {
                ops.push({ op: "delete", path: [...path, k] });
            }
        }
        for (const k of Object.keys(b)) {
            if (!Object.prototype.hasOwnProperty.call(a, k)) {
                ops.push({ op: "set", path: [...path, k], value: clone(b[k]) });
            }
            else {
                diffInto(a[k], b[k], [...path, k], ops);
            }
        }
        return;
    }
    ops.push({ op: "set", path: [...path], value: clone(b) });
}
/**
 * Apply a patch, returning a new document. Pure: the input document
 * and the patch are never mutated. Throws RestlessError("bad_request")
 * on a structurally invalid op/path.
 */
export function applyPatch(doc, patch) {
    let root = clone(doc);
    for (const op of patch) {
        root = applyOp(root, op);
    }
    return root;
}
function navigate(root, path) {
    let cur = root;
    for (const seg of path) {
        if (Array.isArray(cur)) {
            if (typeof seg !== "number" || seg < 0 || seg >= cur.length) {
                throw new RestlessError("bad_request", `applyPatch: bad array index ${String(seg)}`);
            }
            cur = cur[seg];
        }
        else if (isPlainObject(cur)) {
            if (!Object.prototype.hasOwnProperty.call(cur, seg)) {
                throw new RestlessError("bad_request", `applyPatch: missing key ${String(seg)}`);
            }
            cur = cur[seg];
        }
        else {
            throw new RestlessError("bad_request", "applyPatch: path descends into a non-container");
        }
    }
    return cur;
}
function applyOp(root, op) {
    if (!op || typeof op !== "object" || !Array.isArray(op.path)) {
        throw new RestlessError("bad_request", "applyPatch: malformed op");
    }
    switch (op.op) {
        case "set": {
            if (op.path.length === 0)
                return clone(op.value);
            const parent = navigate(root, op.path.slice(0, -1));
            const key = op.path[op.path.length - 1];
            if (Array.isArray(parent)) {
                if (typeof key !== "number" || key < 0 || key > parent.length) {
                    throw new RestlessError("bad_request", `applyPatch: bad array index ${String(key)}`);
                }
                parent[key] = clone(op.value);
            }
            else if (isPlainObject(parent)) {
                parent[key] = clone(op.value);
            }
            else {
                throw new RestlessError("bad_request", "applyPatch: set parent is not a container");
            }
            return root;
        }
        case "delete": {
            if (op.path.length === 0) {
                throw new RestlessError("bad_request", "applyPatch: cannot delete the root");
            }
            const parent = navigate(root, op.path.slice(0, -1));
            const key = op.path[op.path.length - 1];
            if (Array.isArray(parent)) {
                if (typeof key !== "number" || key < 0 || key >= parent.length) {
                    throw new RestlessError("bad_request", `applyPatch: bad array index ${String(key)}`);
                }
                parent.splice(key, 1);
            }
            else if (isPlainObject(parent)) {
                delete parent[key];
            }
            else {
                throw new RestlessError("bad_request", "applyPatch: delete parent is not a container");
            }
            return root;
        }
        case "splice": {
            const target = navigate(root, op.path);
            if (!Array.isArray(target)) {
                throw new RestlessError("bad_request", "applyPatch: splice target is not an array");
            }
            if (typeof op.index !== "number" || op.index < 0 || op.index > target.length ||
                typeof op.deleteCount !== "number" || op.deleteCount < 0 ||
                !Array.isArray(op.items)) {
                throw new RestlessError("bad_request", "applyPatch: bad splice");
            }
            target.splice(op.index, op.deleteCount, ...clone(op.items));
            return root;
        }
        default:
            throw new RestlessError("bad_request", `applyPatch: unknown op ${String(op.op)}`);
    }
}
const ERROR_CODES = new Set([
    "unauthorized", "forbidden", "not_found", "bad_request", "conflict", "internal", "version",
]);
function isRecord(v) {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}
function bad(msg) {
    throw new RestlessError("bad_request", msg);
}
/** Validate an untrusted value as a client->server frame. Throws RestlessError. */
export function parseClientFrame(raw) {
    if (!isRecord(raw) || typeof raw.type !== "string")
        bad("frame must be an object with a type");
    const r = raw;
    switch (r.type) {
        case "hello": {
            if (typeof r.protocol !== "number")
                bad("hello.protocol must be a number");
            if (r.token !== undefined && typeof r.token !== "string")
                bad("hello.token must be a string");
            if (r.sessionId !== undefined && typeof r.sessionId !== "string")
                bad("hello.sessionId must be a string");
            if (r.lastSeq !== undefined && typeof r.lastSeq !== "number")
                bad("hello.lastSeq must be a number");
            return r;
        }
        case "subscribe": {
            if (typeof r.id !== "string" || typeof r.query !== "string")
                bad("subscribe needs string id and query");
            return r;
        }
        case "unsubscribe": {
            if (typeof r.id !== "string")
                bad("unsubscribe needs string id");
            return r;
        }
        case "action": {
            if (typeof r.id !== "string" || typeof r.name !== "string")
                bad("action needs string id and name");
            if (typeof r.idempotencyKey !== "string" || r.idempotencyKey.length === 0) {
                bad("action needs a non-empty idempotencyKey");
            }
            return r;
        }
        case "ping": {
            if (typeof r.t !== "number")
                bad("ping.t must be a number");
            return r;
        }
        default:
            return bad(`unknown client frame type ${String(r.type)}`);
    }
}
/** Validate an untrusted value as a server->client frame. Throws RestlessError. */
export function parseServerFrame(raw) {
    if (!isRecord(raw) || typeof raw.type !== "string")
        bad("frame must be an object with a type");
    const r = raw;
    switch (r.type) {
        case "welcome": {
            if (typeof r.sessionId !== "string" || typeof r.seq !== "number" || typeof r.resumed !== "boolean") {
                bad("welcome needs sessionId, seq, resumed");
            }
            return r;
        }
        case "snapshot": {
            if (typeof r.id !== "string" || typeof r.query !== "string" || typeof r.seq !== "number") {
                bad("snapshot needs id, query, seq");
            }
            return r;
        }
        case "diff": {
            if (typeof r.id !== "string" || typeof r.seq !== "number" || !Array.isArray(r.patch)) {
                bad("diff needs id, seq, patch[]");
            }
            return r;
        }
        case "ack": {
            if (typeof r.id !== "string" || typeof r.seq !== "number")
                bad("ack needs id and seq");
            return r;
        }
        case "error": {
            if (typeof r.code !== "string" || !ERROR_CODES.has(r.code) || typeof r.message !== "string") {
                bad("error needs a known code and a message");
            }
            if (r.id !== undefined && typeof r.id !== "string")
                bad("error.id must be a string");
            return r;
        }
        case "pong": {
            if (typeof r.t !== "number")
                bad("pong.t must be a number");
            return r;
        }
        default:
            return bad(`unknown server frame type ${String(r.type)}`);
    }
}
