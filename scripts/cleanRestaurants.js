import fs from "node:fs";
import path from "node:path";

const INPUT_PATH = path.resolve("public/restaurante_1.geojson");
const OUTPUT_PATH = path.resolve("src/supabase/SeedRestaurante.sql");

const DAYS_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const OSM_DAY_INDEX = { mo: 0, tu: 1, we: 2, th: 3, fr: 4, sa: 5, su: 6 };

function padTime(t) {
  const [h, m] = t.split(":");
  return `${h.padStart(2, "0")}:${m}`;
}

function expandDaySpec(spec) {
  const result = new Set();
  const tokens = spec.toLowerCase().split(",");
  for (const raw of tokens) {
    const token = raw.trim();
    const range = token.match(/^(mo|tu|we|th|fr|sa|su)\s*[-–]\s*(mo|tu|we|th|fr|sa|su)$/);
    if (range) {
      let i = OSM_DAY_INDEX[range[1]];
      const end = OSM_DAY_INDEX[range[2]];
      while (true) {
        result.add(DAYS_ORDER[i]);
        if (i === end) break;
        i = (i + 1) % 7;
      }
      continue;
    }
    if (OSM_DAY_INDEX[token] !== undefined) {
      result.add(DAYS_ORDER[OSM_DAY_INDEX[token]]);
    }
  }
  return [...result];
}

function parseOpeningHours(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed === "24/7") {
    return Object.fromEntries(DAYS_ORDER.map((d) => [d, ["00:00", "24:00"]]));
  }

  const schedule = {};
  const parts = trimmed.split(";").map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    if (/\b(off|closed)\b/i.test(part)) {
      const daySpec = part.replace(/\b(off|closed)\b.*/i, "").trim();
      for (const d of expandDaySpec(daySpec)) delete schedule[d];
      continue;
    }

    const timeMatch = part.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
    if (!timeMatch) continue;

    const hours = [padTime(timeMatch[1]), padTime(timeMatch[2])];
    const dayPart = part.slice(0, timeMatch.index).trim();
    const days = dayPart ? expandDaySpec(dayPart) : DAYS_ORDER;

    for (const d of days) {
      schedule[d] = hours;
    }
  }

  return Object.keys(schedule).length ? schedule : null;
}

function extractCoords(geometry) {
  if (!geometry || !geometry.coordinates) return null;
  if (geometry.type === "Point") {
    const [lng, lat] = geometry.coordinates;
    return Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null;
  }
  // Dacă un restaurant e poligon (clădire), calculăm centrul aproximativ
  const ring =
    geometry.type === "Polygon"
      ? geometry.coordinates[0]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates[0]?.[0]
        : null;
  if (!ring || ring.length < 3) return null;
  const count = ring.length - 1;
  let sumLng = 0;
  let sumLat = 0;
  for (let i = 0; i < count; i++) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }
  return [+(sumLng / count).toFixed(6), +(sumLat / count).toFixed(6)];
}

function extractOsmId(feature) {
  const raw = feature.id ?? feature.properties?.["@id"] ?? feature.properties?.id;
  if (!raw) return null;
  const match = String(raw).match(/(\d+)/);
  return match ? match[1] : null;
}

function buildAddress(p) {
  const streetAndNo = [p["addr:street"], p["addr:housenumber"]].filter(Boolean).join(" ").trim();
  if (streetAndNo) return streetAndNo;
  return (p["addr:full"] || p["addr:place"] || "").trim() || null;
}

function sqlText(value) {
  if (value === null || value === undefined || value === "") return "NULL";
  return `'${String(value).replace(/'/g, "''")}'`;
}

const geojson = JSON.parse(fs.readFileSync(INPUT_PATH, "utf8"));
const features = geojson.features || [];

const seenOsmIds = new Set();
const rows = [];
const stats = {
  total: features.length,
  skippedNoName: 0,
  skippedNoGeom: 0,
  skippedDuplicate: 0,
  withAddress: 0,
  withHours: 0,
  withCuisine: 0,
  withPhone: 0,
  withWebsite: 0
};

for (const feature of features) {
  const p = feature.properties || {};
  const name = (p.name || "").trim();
  if (!name) {
    stats.skippedNoName++;
    continue;
  }

  const coords = extractCoords(feature.geometry);
  if (!coords) {
    stats.skippedNoGeom++;
    continue;
  }

  const osmId = extractOsmId(feature);
  if (osmId) {
    if (seenOsmIds.has(osmId)) {
      stats.skippedDuplicate++;
      continue;
    }
    seenOsmIds.add(osmId);
  }

  const address = buildAddress(p);
  const openingHours = parseOpeningHours(p.opening_hours);
  const cuisine = (p.cuisine || "").trim() || null;
  const phone = (p.phone || p["contact:phone"] || "").trim() || null;
  const website = (p.website || p["contact:website"] || "").trim() || null;

  if (address) stats.withAddress++;
  if (openingHours) stats.withHours++;
  if (cuisine) stats.withCuisine++;
  if (phone) stats.withPhone++;
  if (website) stats.withWebsite++;

  const hoursSql = openingHours ? `${sqlText(JSON.stringify(openingHours))}::jsonb` : "NULL";
  const geomSql = `'SRID=4326;POINT(${coords[0]} ${coords[1]})'`;

  rows.push(
    `(${osmId ?? "NULL"}, ${sqlText(name)}, ${sqlText(address)}, ${hoursSql}, ${sqlText(cuisine)}, ${sqlText(phone)}, ${sqlText(website)}, ${geomSql})`
  );
}

const chunks = [];
chunks.push("-- Generat automat din public/restaurante_1.geojson");
chunks.push("alter table public.restaurants add column if not exists cuisine text;\n");

const BATCH_SIZE = 200;
for (let i = 0; i < rows.length; i += BATCH_SIZE) {
  const batch = rows.slice(i, i + BATCH_SIZE);
  chunks.push(
    `insert into public.restaurants (osm_id, name, address, opening_hours, cuisine, phone, website, geom) values\n` +
      batch.join(",\n") +
      `\non conflict (osm_id) do nothing;\n`
  );
}

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
fs.writeFileSync(OUTPUT_PATH, chunks.join("\n"), "utf8");

console.log("=== Curățare finalizată ===");
console.log(`Total în GeoJSON:      ${stats.total}`);
console.log(`Eliminate fără nume:   ${stats.skippedNoName}`);
console.log(`Eliminate fără geom:   ${stats.skippedNoGeom}`);
console.log(`Duplicate osm_id:      ${stats.skippedDuplicate}`);
console.log(`Exportate în SQL:      ${rows.length}`);
console.log(`--- Acoperire câmpuri ---`);
console.log(`Cu adresă:             ${stats.withAddress}`);
console.log(`Cu program (JSONB):    ${stats.withHours}`);
console.log(`Cu bucătărie:          ${stats.withCuisine}`);
console.log(`Cu telefon:            ${stats.withPhone}`);
console.log(`Cu website:            ${stats.withWebsite}`);
console.log(`Fișier generat:        ${OUTPUT_PATH}`);