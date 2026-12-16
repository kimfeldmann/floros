/* Floros local-storage boundary (ARCH-08 module).
   Classic <script src> in the page (globals for the inline script), requireable
   from Node tests. Depends on the contract module (C.*) and, at call time only,
   on the main script's normalizeLoadedValue/assignMemory globals. */
(function (root) {
"use strict";
var C = (typeof module !== "undefined" && module.exports) ? require("./floros-contract.js") : root;
var LS_DIAG = {};
/* LS_STATE records the last load verdict per key so a writer can tell apart
   "key absent", "healthy", "partially valid", "corrupt container" and a
   "read error" — they are NOT interchangeable (R02-03). */
var LS_STATE = {};
function lsDiag(key, msg) { (LS_DIAG[key] = LS_DIAG[key] || []).push(msg); }
var LS_SCHEMAS = {
  "scc-contributions": { container: "array", item: "contribution", fallback: [] },
  "scc-comments": { container: "object", value: "commentList", fallback: {} },
  "scc-votes": { container: "object", value: "vote", fallback: {} },
  "scc-watchlist": { container: "array", item: "watchId", fallback: [] }
};
/* loadJSONEx(key) -> { status, value, raw } with status one of
   "absent" | "ok" | "partial" | "corrupt" | "error".
   - "error":   the read itself threw — value is the fallback, raw is null and
                the original bytes in storage are untouched;
   - "corrupt": container unparseable / wrong type — original bytes kept;
   - "partial": container parsed but some items were dropped (diag recorded);
   - "ok":      everything valid;
   - "absent":  key missing.
   loadJSON(key) keeps the old convenience shape (just the value) for UI code. */
function loadJSONEx(key) {
  var schema = LS_SCHEMAS[key];
  if (!schema) return { status: "absent", value: undefined, raw: null };
  var fb = schema.fallback;
  LS_DIAG[key] = [];
  var raw;
  try { raw = localStorage.getItem(key); } catch (e) {
    LS_STATE[key] = "error";
    lsDiag(key, "read error: " + e);
    return { status: "error", value: fb, raw: null };
  }
  if (raw == null) { LS_STATE[key] = "absent"; return { status: "absent", value: fb, raw: null }; }
  var val;
  try { val = JSON.parse(raw); } catch (e) {
    LS_STATE[key] = "corrupt";
    lsDiag(key, "unparseable JSON; original bytes kept in storage, writes refused until explicit recovery");
    return { status: "corrupt", value: fb, raw: raw };
  }
  var dropped = 0;
  if (schema.container === "array") {
    if (!Array.isArray(val)) {
      LS_STATE[key] = "corrupt";
      lsDiag(key, "expected an array, got " + typeof val + "; original bytes kept, writes refused");
      return { status: "corrupt", value: fb, raw: raw };
    }
    var items = val.filter(function (item, i) {
      var ok = schema.item === "contribution" ? C.isContribution(item) : C.isWatchId(item);
      if (!ok) { lsDiag(key, "dropped malformed item #" + i); dropped++; }
      return ok;
    });
    if (schema.item === "contribution") {
      /* origin comes from the actual source of record: everything in
         scc-contributions is a local draft, with or without a legacy flag */
      items = items.map(function (x) { if (x.local !== true) x.local = true; return x; });
    }
    LS_STATE[key] = dropped ? "partial" : "ok";
    return { status: LS_STATE[key], value: items, raw: raw };
  }
  if (!val || typeof val !== "object" || Array.isArray(val)) {
    LS_STATE[key] = "corrupt";
    lsDiag(key, "expected an object, got " + (Array.isArray(val) ? "array" : typeof val) + "; original bytes kept, writes refused");
    return { status: "corrupt", value: fb, raw: raw };
  }
  var out = {};
  Object.keys(val).forEach(function (k) {
    var v = val[k];
    if (schema.value === "commentList") {
      if (!Array.isArray(v)) { lsDiag(key, "key " + k + ": expected a comment list, dropped"); dropped++; return; }
      var kept = v.filter(function (c, i) {
        var ok = C.isComment(c);
        if (!ok) { lsDiag(key, "key " + k + ": dropped malformed comment #" + i); dropped++; }
        return ok;
      });
      out[k] = kept;
    } else if (schema.value === "vote") {
      if (C.isVote(v)) out[k] = v; else { lsDiag(key, "key " + k + ": dropped malformed vote"); dropped++; }
    }
  });
  LS_STATE[key] = dropped ? "partial" : "ok";
  return { status: LS_STATE[key], value: out, raw: raw };
}
function loadJSON(key) { return loadJSONEx(key).value; }
function saveJSON(key, val) {
  var raw;
  try { raw = JSON.stringify(val); } catch (e) { return false; }
  try { localStorage.setItem(key, raw); } catch (e) { return false; }
  /* R02-05: a successful setItem is a confirmed durable write. The read-back
     below is best-effort diagnostics only — its failure must not turn a
     confirmed write into a reported failure. */
  try {
    if (localStorage.getItem(key) !== raw) lsDiag(key, "read-back mismatch after confirmed write");
  } catch (e) { lsDiag(key, "read-back unavailable; write was already confirmed"); }
  return true;
}
/* R02-02: cross-tab write safety.
   Primary: Web Locks (navigator.locks), exclusive mode (the default; never
   "steal"), one lock per storage key; the browser auto-releases the lock when
   the tab closes. Inside the lock the WHOLE write happens: fresh read from
   storage, apply the change to that fresh value, write, read-back confirm
   (saveJSON), then release.
   Fallback when navigator.locks is missing (older browsers, or file:// with no
   web server): merge by identity — independent records (different ids/keys)
   union in, while a same-record change (same draft id, same vote/comment key)
   is a conflict: the write is refused, the bilingual alert is shown and the
   form stays editable. Nothing is ever silently overwritten. */
function hasLocks() {
  try { return !!(navigator.locks && typeof navigator.locks.request === "function"); }
  catch (e) { return false; }
}
function withKeyLock(key, fn) {
  if (hasLocks()) return navigator.locks.request("floros:" + key, fn);
  return Promise.resolve().then(fn);
}
function saveFailMsg(res) {
  return t(res === "conflict"
    ? "Another tab changed this at the same time — nothing was overwritten. Please try again."
    : "Could not save on this device. Nothing was lost — please try again.");
}
/* commitStored(key, base, applyDelta): applyDelta(fresh, base) returns the next
   value to commit, or null to refuse as a conflict. The write + read-back
   confirmation happen inside the key lock. Resolves "ok" | "conflict" | "error". */
/* ARCH-03: before writing over a partially valid container, stash its
   original raw bytes so damaged items stay recoverable. The copy must be
   CONFIRMED (read back) before the main key is touched — if the quarantine
   write fails, the caller refuses the whole operation and the original
   bytes, old state and the editable form stay untouched. */
function quarantineRaw(key, raw) {
  var qk = "scc-quarantine:" + key;
  try {
    localStorage.setItem(qk, raw);
    if (localStorage.getItem(qk) !== raw) { lsDiag(key, "quarantine copy not confirmed on read-back"); return false; }
    return true;
  } catch (e) { lsDiag(key, "quarantine copy failed: " + e); return false; }
}
/* commitStored(key, base, applyDelta): applyDelta(fresh, base) returns the next
   value to commit, or null to refuse as a conflict. The write + read-back
   confirmation happen inside the key lock. Resolves "ok" | "conflict" | "error".
   Safety rules (R02-02/R02-03):
   - a read ERROR or a CORRUPT container refuses the write — old bytes, UI state
     and the editable form are left untouched;
   - a PARTIALLY valid container is quarantined first and the quarantine copy
     must be confirmed (ARCH-03); only then may the healthy subset be written —
     on quarantine failure the write is refused before any mutation;
   - read-verify-write: the raw value is re-read immediately before setItem and
     must equal the snapshot the delta was computed from. There is no await
     between the two reads and the write, so no legitimate writer can
     interleave; any mismatch means the snapshot was stale (racing or injected
     write) and the operation is refused BEFORE any unsafe commit — this is
     what makes the no-Web-Locks fallback provably safe. */
function commitStored(key, base, applyDelta) {
  return withKeyLock(key, function () {
    var freshRes = loadJSONEx(key);
    if (freshRes.status === "error" || freshRes.status === "corrupt") return "error";
    /* ARCH-03: a partially valid container may be replaced ONLY after its
       original bytes are confirmed saved in quarantine; otherwise refuse
       before any mutation of the main key */
    if (freshRes.status === "partial" && !quarantineRaw(key, freshRes.raw)) return "error";
    var next = applyDelta(normalizeLoadedValue(key, freshRes.value), base);
    if (next == null) return "conflict";
    var rawNow;
    try { rawNow = localStorage.getItem(key); } catch (e) { return "error"; }
    if (rawNow !== freshRes.raw) return "conflict";
    if (!saveJSON(key, next)) return "error";
    return { committed: next };
  }).catch(function () { return "error"; }).then(function (res) {
    if (res && res.committed) { assignMemory(key, res.committed); return "ok"; }
    return res || "error";
  });
}
/* One rule with or without Web Locks: independent records (different ids)
   merge in; a same-id record that is byte-identical is an already-applied
   retry (no duplicate); a same-id record with different content is a
   conflict and the write is refused. */
function deltaAppendContribution(fresh, base, record) {
  var existing = null;
  fresh.forEach(function (e) { if (e.id === record.id) existing = e; });
  if (existing) return JSON.stringify(existing) === JSON.stringify(record) ? fresh : null;
  return fresh.concat([record]);
}
function deltaSetVote(fresh, base, k, want) {
  if (!hasLocks() && (k in fresh) && fresh[k] !== base[k] && fresh[k] !== want) return null; // same-key conflict
  var n = Object.assign({}, fresh);
  if (want === undefined) delete n[k]; else n[k] = want;
  return n;
}
function deltaAppendComment(fresh, base, k, comment) {
  if (!(k in fresh)) { var n0 = Object.assign({}, fresh); n0[k] = [comment]; return n0; }
  var cur = fresh[k], prev = base[k] || [];
  var same = JSON.stringify(cur) === JSON.stringify(prev);
  var has = cur.some(function (c) { return JSON.stringify(c) === JSON.stringify(comment); });
  if (hasLocks()) { var n1 = Object.assign({}, fresh); n1[k] = cur.concat([comment]); return n1; }
  if (!same && !has) return null; // list changed by another tab: conflict
  var n2 = Object.assign({}, fresh); n2[k] = has ? cur : cur.concat([comment]); return n2;
}
function deltaToggleWatch(fresh, base, k) {
  var inFresh = fresh.indexOf(k) !== -1;
  var inBase = base.indexOf(k) !== -1;
  var want = !inBase;
  if (!hasLocks()) {
    if (inFresh === want && inFresh !== inBase) return fresh; // already applied by the other tab
    if (inFresh !== inBase && inFresh !== want) return null; // conflict
  }
  var n = fresh.slice();
  var fi = n.indexOf(k);
  if (fi === -1) n.push(k); else n.splice(fi, 1);
  return n;
}

var api = {
  LS_DIAG: LS_DIAG, LS_STATE: LS_STATE, LS_SCHEMAS: LS_SCHEMAS, lsDiag: lsDiag,
  loadJSONEx: loadJSONEx, loadJSON: loadJSON, saveJSON: saveJSON,
  hasLocks: hasLocks, withKeyLock: withKeyLock, saveFailMsg: saveFailMsg,
  quarantineRaw: quarantineRaw, commitStored: commitStored,
  deltaAppendContribution: deltaAppendContribution, deltaSetVote: deltaSetVote,
  deltaAppendComment: deltaAppendComment, deltaToggleWatch: deltaToggleWatch
};
root.FlorosStore = api;
Object.keys(api).forEach(function (k) { root[k] = api[k]; });
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
