#!/usr/bin/env node
/*
 * validate-entries.js
 * Floros public data checker. Reads entries.geojson, checks every entry
 * against the project's data contract and prints a report.
 *
 * Usage:   node validate-entries.js [file]     (default: entries.geojson)
 * Exit:    0 = no errors (warnings allowed), 1 = at least one error.
 * Needs:   Node 18 or newer. No packages to install.
 *
 * This file is also the written contract for the public data file
 * (requirement R04 of the implementation specification): if you change
 * what an entry may contain, change the constants below in the same commit.
 */

"use strict";

const fs = require("fs");
const path = require("path");

/* ------------------------------------------------------------------ *
 * The data contract (the rules an entry must follow)
 * ------------------------------------------------------------------ */

// The four outcome categories (V3.0 rename).
const CATEGORIES = ["green", "energy", "move", "vacant"];

// The curated tag vocabulary (V3.0 plus the V3.1 additions), grouped for
// readability. Entries may carry at most three tags.
const TAGS = [
  // green
  "Shade", "Stormwater", "Wildlife", "Pocket park", "Street trees",
  "Waterways", "Local Food",
  // energy
  "Solar", "Community Energy", "Repair & Reuse", "Insulation", "Zero Waste",
  // move
  "Walking", "Cycling", "Safer crossings", "Traffic calming",
  // vacant
  "Vacant Space", "Community garden", "Outdoor classroom", "Meeting place",
];

// Life-cycle stages: 0 Idea, 1 Backed, 2 Dialogue, 3 Happening.
// An initiative may omit "status"; the app then treats it as 3.
const STATUSES = [0, 1, 2, 3];

// Two bands, both verified against the app's own CITY_BOUNDS (V3.8 line 1609).
// CITY is the map's real contribution area: the draw tool refuses points
// outside it. An entry beyond it still renders (hand-added entries can), so
// the checker only warns: check you really meant that spot.
const CITY = { minLng: 24.50, maxLng: 25.15, minLat: 59.30, maxLat: 59.55 };
// REGION is the wider honest Tallinn neighbourhood: beyond it a coordinate is
// almost certainly a mistake (in the sea, in another country, swapped numbers).
const REGION = { minLng: 24.4, maxLng: 25.3, minLat: 59.3, maxLat: 59.6 };

// Which tags the contribution form offers per category (V3.8 CAT_TAGS). The
// page still renders a tag from another category, so this is a warning.
const CAT_TAGS = {
  green: ["Shade", "Stormwater", "Waterways", "Wildlife", "Pocket park", "Street trees", "Local Food"],
  energy: ["Solar", "Community Energy", "Repair & Reuse", "Insulation", "Zero Waste"],
  move: ["Walking", "Cycling", "Safer crossings", "Traffic calming"],
  vacant: ["Vacant Space", "Community garden", "Outdoor classroom", "Meeting place"],
};

// Geometry the site can draw today: Point and LineString. Polygon is kept
// for older data and rendered read-only; the checker warns about it.
const GEOMETRIES = ["Point", "LineString", "Polygon"];

/* ------------------------------------------------------------------ *
 * Report helpers
 * ------------------------------------------------------------------ */

const lines = [];
let errorCount = 0;
let warningCount = 0;

function fail(id, index, field, message) {
  errorCount += 1;
  lines.push(`ERROR   id=${id === null ? "?" : id} (entry ${index + 1})  "${field}": ${message}`);
}

function warn(id, index, field, message) {
  warningCount += 1;
  lines.push(`WARNING id=${id === null ? "?" : id} (entry ${index + 1})  "${field}": ${message}`);
}

function looksSwapped(lng, lat) {
  // A Tallinn latitude (~59.4) in the longitude slot, and a Tallinn
  // longitude (~24.7) in the latitude slot.
  return lng >= REGION.minLat && lng <= REGION.maxLat &&
         lat >= REGION.minLng && lat <= REGION.maxLng;
}

function inCity(lng, lat) {
  return lng >= CITY.minLng && lng <= CITY.maxLng &&
         lat >= CITY.minLat && lat <= CITY.maxLat;
}

function inRegion(lng, lat) {
  return lng >= REGION.minLng && lng <= REGION.maxLng &&
         lat >= REGION.minLat && lat <= REGION.maxLat;
}

/* ------------------------------------------------------------------ *
 * Field checks
 * ------------------------------------------------------------------ */

function checkPosition(id, index, p, where) {
  if (!Array.isArray(p) || p.length !== 2) {
    fail(id, index, "geometry", `${where} is not a [longitude, latitude] pair`);
    return;
  }
  const [lng, lat] = p;
  if (typeof lng !== "number" || typeof lat !== "number" ||
      !Number.isFinite(lng) || !Number.isFinite(lat)) {
    fail(id, index, "geometry", `${where} must be numbers, found [${lng}, ${lat}]`);
    return;
  }
  if (looksSwapped(lng, lat)) {
    fail(id, index, "geometry",
      `${where} looks swapped: longitude slot holds ${lng} (a latitude) and latitude slot holds ${lat} (a longitude)`);
    return;
  }
  if (!inRegion(lng, lat)) {
    fail(id, index, "geometry",
      `${where} [${lng}, ${lat}] is far outside the Tallinn area (longitude ${REGION.minLng} to ${REGION.maxLng}, latitude ${REGION.minLat} to ${REGION.maxLat})`);
  } else if (!inCity(lng, lat)) {
    warn(id, index, "geometry",
      `${where} [${lng}, ${lat}] is outside the map's own contribution area (longitude ${CITY.minLng} to ${CITY.maxLng}, latitude ${CITY.minLat} to ${CITY.maxLat}); fine only if you added this spot by hand on purpose`);
  }
}

function checkGeometry(id, index, geo) {
  if (geo === null || typeof geo !== "object" || typeof geo.type !== "string") {
    fail(id, index, "geometry", "missing or invalid geometry object");
    return;
  }
  if (!GEOMETRIES.includes(geo.type)) {
    fail(id, index, "geometry", `unsupported type "${geo.type}" (allowed: ${GEOMETRIES.join(", ")})`);
    return;
  }
  const coords = geo.coordinates;
  if (geo.type === "Point") {
    checkPosition(id, index, coords, "the point position");
  } else if (geo.type === "LineString") {
    if (!Array.isArray(coords) || coords.length < 2) {
      fail(id, index, "geometry", "a line needs at least two positions");
      return;
    }
    coords.forEach((p, i) => checkPosition(id, index, p, `line position ${i + 1}`));
  } else if (geo.type === "Polygon") {
    warn(id, index, "geometry",
      "Polygon is legacy display-only: it still renders, but new areas cannot be drawn anymore");
    if (!Array.isArray(coords) || coords.length < 1 || !Array.isArray(coords[0])) {
      fail(id, index, "geometry", "polygon coordinates must be a list of rings");
      return;
    }
    if (coords.length > 1) {
      warn(id, index, "geometry",
        `${coords.length - 1} interior ring(s) (holes): the map only draws the outer ring, so holes do not appear`);
    }
    coords.forEach((ring, r) => {
      if (ring.length < 4) {
        fail(id, index, "geometry", `polygon ring ${r + 1} needs at least four positions`);
      } else {
        const first = JSON.stringify(ring[0]);
        const last = JSON.stringify(ring[ring.length - 1]);
        if (first !== last) {
          fail(id, index, "geometry", `polygon ring ${r + 1} is not closed (first position must equal the last)`);
        }
      }
      ring.forEach((p, i) => checkPosition(id, index, p, `polygon ring ${r + 1} position ${i + 1}`));
    });
  }
}

function validDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function checkProperties(id, index, p, groupMembers) {
  const isInitiative = p.kind === "initiative";

  // category
  if (typeof p.category !== "string" || !CATEGORIES.includes(p.category)) {
    fail(id, index, "category",
      `missing or unknown category "${p.category}" (allowed: ${CATEGORIES.join(", ")})`);
  }

  // status
  if (p.status === undefined) {
    if (!isInitiative) {
      fail(id, index, "status", "missing; only initiatives may omit it (the app then reads it as Happening)");
    }
  } else if (!STATUSES.includes(p.status)) {
    fail(id, index, "status", `"${p.status}" is not one of ${STATUSES.join(", ")}`);
  }

  // kind
  if (p.kind !== undefined && p.kind !== "initiative") {
    fail(id, index, "kind", `unknown kind "${p.kind}" (only "initiative" exists)`);
  }
  if (isInitiative && (typeof p.when !== "string" || p.when.trim() === "")) {
    fail(id, index, "when", "an initiative needs a \"when\" schedule line");
  }

  // title
  if (typeof p.title !== "string" || p.title.trim() === "") {
    fail(id, index, "title", "missing or empty");
  } else if (/\[[^\]]+\]/.test(p.title)) {
    warn(id, index, "title", `looks like an unfilled template placeholder: "${p.title}"`);
  }

  // desc
  if (typeof p.desc !== "string" || p.desc.trim() === "") {
    fail(id, index, "desc", "missing or empty");
  } else if (["...", "\u2026"].includes(p.desc.trim())) {
    warn(id, index, "desc", `placeholder text: "${p.desc}"`);
  }

  // date
  if (!validDate(p.date)) {
    fail(id, index, "date", `"${p.date}" is not a valid YYYY-MM-DD date`);
  }

  // moved (optional)
  if (p.moved !== undefined) {
    if (!validDate(p.moved)) {
      fail(id, index, "moved", `"${p.moved}" is not a valid YYYY-MM-DD date`);
    } else if (validDate(p.date) && p.moved < p.date) {
      warn(id, index, "moved", `"moved" (${p.moved}) is earlier than "date" (${p.date})`);
    }
  }

  // seed (optional)
  if (p.seed !== undefined && typeof p.seed !== "boolean") {
    fail(id, index, "seed", `"${p.seed}" must be true or false`);
  }

  // group (optional)
  if (p.group !== undefined) {
    if (typeof p.group !== "string" || p.group.trim() === "") {
      fail(id, index, "group", "must be a non-empty word when present");
    } else {
      groupMembers.set(p.group, (groupMembers.get(p.group) || 0) + 1);
    }
  }

  // tags (optional, max three, closed vocabulary)
  if (p.tags !== undefined) {
    if (!Array.isArray(p.tags)) {
      fail(id, index, "tags", "must be a list");
    } else {
      if (p.tags.length > 3) {
        warn(id, index, "tags", `${p.tags.length} tags; the contribution form caps at three`);
      }
      for (const t of p.tags) {
        if (!TAGS.includes(t)) {
          fail(id, index, "tags",
            `"${t}" is not in the vocabulary; unknown tags are silently dropped by the page, so fix the file`);
        } else if (typeof p.category === "string" &&
                   Array.isArray(CAT_TAGS[p.category]) &&
                   !CAT_TAGS[p.category].includes(t)) {
          warn(id, index, "tags",
            `"${t}" is not one of the ${p.category} category's tags; the page still shows it, but the contribution form would not have offered it`);
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * Main
 * ------------------------------------------------------------------ */

function main() {
  const file = process.argv[2] || "entries.geojson";
  const abs = path.resolve(file);

  let raw;
  try {
    raw = fs.readFileSync(abs, "utf8");
  } catch (e) {
    console.error(`Cannot read ${file}: ${e.message}`);
    process.exit(1);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.error(`FAIL  ${file} is not valid JSON: ${e.message}`);
    process.exit(1);
  }

  if (data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
    console.error(`FAIL  ${file} is not a GeoJSON FeatureCollection (its "type" must be "FeatureCollection" and "features" a list)`);
    process.exit(1);
  }

  const seenIds = new Map();
  const seenTitles = new Map();
  const groupMembers = new Map();

  data.features.forEach((f, index) => {
    const id = f && f.properties && f.properties.id !== undefined ? f.properties.id : null;
    if (f === null || typeof f !== "object" || f.type !== "Feature") {
      fail(id, index, "type", `entry is not a GeoJSON Feature`);
      return;
    }
    // id
    const pid = f.properties && f.properties.id;
    if (pid === undefined) {
      fail(id, index, "id", "missing");
    } else if (!Number.isInteger(pid) || pid < 1 || !Number.isSafeInteger(pid)) {
      fail(id, index, "id", `"${pid}" must be a whole number (1 or bigger)`);
    } else if (seenIds.has(pid)) {
      fail(id, index, "id", `duplicate id: ${pid} already used by entry ${seenIds.get(pid) + 1}`);
    } else {
      seenIds.set(pid, index);
    }
    // properties object
    if (f.properties === null || typeof f.properties !== "object" || Array.isArray(f.properties)) {
      fail(pid, index, "properties", "missing or not an object");
      return;
    }
    checkGeometry(pid, index, f.geometry);
    checkProperties(pid, index, f.properties, groupMembers);

    // duplicate title (warning: same idea may exist twice by mistake)
    const title = f.properties.title;
    if (typeof title === "string") {
      const key = title.trim().toLowerCase();
      if (seenTitles.has(key)) {
        warn(pid, index, "title", `"${title}" is used by entry ${seenTitles.get(key) + 1} as well`);
      } else {
        seenTitles.set(key, index);
      }
    }
  });

  // groups make sense with two or more members
  for (const [g, n] of groupMembers) {
    if (n < 2) {
      warningCount += 1;
      lines.push(`WARNING group "${g}" has only one member; the on-map gallery will not appear`);
    }
  }

  console.log(`Floros data checker  ·  file: ${file}`);
  console.log(`Entries checked: ${data.features.length}`);
  console.log("");
  if (lines.length > 0) {
    lines.forEach((l) => console.log(l));
    console.log("");
  }
  console.log(`Errors: ${errorCount}  ·  Warnings: ${warningCount}`);
  if (errorCount > 0) {
    console.log("RESULT: FAIL  (fix the errors above, then run again)");
    process.exit(1);
  }
  console.log(warningCount > 0
    ? "RESULT: PASS  (no errors; look through the warnings before publishing)"
    : "RESULT: PASS  (no errors, no warnings)");
}

main();
