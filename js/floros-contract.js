/* Floros data contract + codecs (ARCH-08 module).
   Pure functions only — no DOM, no Leaflet, no storage — so the SAME file is
   loaded by the page (classic <script src>, relative path, no build step)
   and required by the Node test suite. The written contract for the public
   data file lives in validate-entries.js; this module is the runtime half. */
(function (root) {
"use strict";
var TAGS = ["Shade", "Stormwater", "Waterways", "Wildlife", "Pocket park", "Street trees", "Local Food", "Solar", "Community Energy", "Repair & Reuse", "Insulation", "Zero Waste", "Walking", "Cycling", "Safer crossings", "Traffic calming", "Vacant Space", "Community garden", "Outdoor classroom", "Meeting place"];

function featureToEntry(f) {
  var g = f.geometry, p = f.properties, coords;
  if (g.type === "Point") {
    coords = [[g.coordinates[1], g.coordinates[0]]];
  } else if (g.type === "LineString") {
    coords = g.coordinates.map(function (c) { return [c[1], c[0]]; });
  } else { /* Polygon: first ring; drop the repeated closing point if present */
    var ring = g.coordinates[0];
    /* ARCH-08 ring policy — consistent deviation with diagnostics: interior
       rings (holes) are NOT preserved anywhere (map draws the outer ring, the
       export writes the outer ring, the CLI warns). Real data has none. */
    if (g.coordinates.length > 1) {
      try { console.warn("Floros: entry id=" + p.id + " polygon has " + (g.coordinates.length - 1) + " interior ring(s); only the outer ring is kept (map, export and CLI all agree)"); } catch (e) {}
    }
    if (ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring = ring.slice(0, -1);
    coords = ring.map(function (c) { return [c[1], c[0]]; });
  }
  return {
    id: p.id,
    type: g.type === "Point" ? "pin" : g.type === "LineString" ? "line" : "area",
    kind: p.kind || "proposal",
    category: p.category,
    /* one lifecycle since v0.11: an initiative without a "status" IS stage 4
       (Happening) — entries.geojson written before v0.11 needs no change */
    status: p.kind === "initiative" && p.status == null ? 3 : p.status,
    date: p.date,
    /* v2.4: optional "moved" — the date the maker last moved this entry
       up a stage; real movements, set by hand, never invented here */
    moved: p.moved || "",
    seed: p.seed === true, group: p.group || null,
    title: p.title, desc: p.desc, climate: p.climate || "", when: p.when || "", coords: coords,
    /* v2.7: tags — only words from the curated TAGS list survive the load */
    tags: Array.isArray(p.tags) ? p.tags.filter(function (x) { return TAGS.indexOf(x) !== -1; }) : []
  };
}
/* the reverse: an entry as a ready-to-paste GeoJSON feature (goes into the
   review email, so accepting a contribution = copy, paste, commit) */
function entryToFeature(e) {
  var geom;
  if (e.type === "pin") {
    geom = { type: "Point", coordinates: [e.coords[0][1], e.coords[0][0]] };
  } else if (e.type === "line") {
    geom = { type: "LineString", coordinates: e.coords.map(function (c) { return [c[1], c[0]]; }) };
  } else {
    var ring = e.coords.map(function (c) { return [c[1], c[0]]; });
    ring.push([e.coords[0][1], e.coords[0][0]]);
    geom = { type: "Polygon", coordinates: [ring] };
  }
  /* each kind carries only its own required line: proposals a climate test,
     initiatives a what/when schedule (JSON.stringify drops the undefined one) */
  /* ARCH-08: the publication fields seed and group survive the round trip
     (undefined values are dropped by JSON.stringify, like moved/tags) */
  return { type: "Feature", geometry: geom, properties: { id: e.id, category: e.category, kind: e.kind || "proposal", status: e.status != null ? e.status : (e.kind === "initiative" ? 3 : 0), date: e.date, moved: e.moved || undefined, seed: e.seed === true ? true : undefined, group: e.group || undefined, tags: (e.tags && e.tags.length) ? e.tags : undefined, title: e.title, desc: e.desc, climate: e.kind === "initiative" ? undefined : (e.climate || ""), when: e.kind === "initiative" ? (e.when || "") : undefined } };
}
/* ARCH-08: one strict, shared parse of a ledger feature. Returns
   { entry } or { error } where error names the index, the id (when known)
   and the offending field — the same diagnostics the CLI prints. The
   runtime keeps every valid neighbour and only skips the invalid record. */
function parseLedgerFeature(f, index) {
  var id = f && f.properties && f.properties.id !== undefined ? f.properties.id : null;
  var label = "entry " + (index + 1) + (id !== null ? " (id=" + id + ")" : "");
  try {
    if (!f || typeof f !== "object" || f.type !== "Feature") throw new Error("type: not a GeoJSON Feature");
    if (!f.geometry || typeof f.geometry.type !== "string" || ["Point", "LineString", "Polygon"].indexOf(f.geometry.type) === -1)
      throw new Error("geometry: missing or unsupported type");
    if (!f.properties || typeof f.properties !== "object" || Array.isArray(f.properties))
      throw new Error("properties: missing or not an object");
    if (!Number.isInteger(f.properties.id) || f.properties.id < 1)
      throw new Error("id: must be a whole number (1 or bigger)");
    if (typeof f.properties.title !== "string" || !f.properties.title.trim())
      throw new Error("title: missing or empty");
    var e = featureToEntry(f);
    if (!validCoords(e.type, e.coords)) throw new Error("geometry: coordinates invalid for type " + e.type);
    return { entry: e };
  } catch (err) {
    return { error: label + " — " + (err && err.message ? err.message : String(err)) };
  }
}
/* Geometry is checked against the actually supported types: pin (1 point),
   line (>=2 points), area (>=3 points); every point is a [lat,lng] pair of
   finite numbers (1e400 parses to Infinity and is rejected here). */
function validCoords(type, coords) {
  if (!Array.isArray(coords)) return false;
  var need = type === "pin" ? 1 : type === "line" ? 2 : 3;
  if (coords.length < need) return false;
  return coords.every(function (p) {
    return Array.isArray(p) && p.length === 2 &&
      typeof p[0] === "number" && typeof p[1] === "number" &&
      isFinite(p[0]) && isFinite(p[1]);
  });
}
function isContribution(e) {
  return !!e && typeof e === "object" && !Array.isArray(e) && typeof e.id === "number" &&
    typeof e.title === "string" &&
    (e.type === "pin" || e.type === "line" || e.type === "area") &&
    validCoords(e.type, e.coords);
}
function isComment(c) {
  return !!c && typeof c === "object" && typeof c.name === "string" && typeof c.text === "string";
}
function isVote(v) { return v === "up" || v === "down"; }
/* ARCH-05: a legacy ambiguous id is stored in the explicit, readable form
   "ambiguous:<id>" — accepted here, never resolved to a card, preserved
   across loads and writes for manual recovery */
function isWatchId(v) { return typeof v === "number" || (typeof v === "string" && /^(local|seed|ambiguous):\d+$/.test(v)); }
function rid(e) { return (e && e.local ? "local:" : "seed:") + e.id; }
function legacyRid(k) { var n = Number(k); return (Number.isFinite(n) && Math.abs(n) >= 1e12) ? "local:" + k : "seed:" + k; }

var api = {
  TAGS: TAGS,
  featureToEntry: featureToEntry, entryToFeature: entryToFeature, parseLedgerFeature: parseLedgerFeature,
  validCoords: validCoords, isContribution: isContribution, isComment: isComment, isVote: isVote, isWatchId: isWatchId,
  rid: rid, legacyRid: legacyRid
};
root.FlorosContract = api;
Object.keys(api).forEach(function (k) { root[k] = api[k]; });
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
