import fs from "node:fs";
import path from "node:path";

const INPUT_PATH = path.resolve("public/restaurante_1.geojson");
const OUTPUT_PATH = path.resolve("src/supabase/UpdateAdrese.sql");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function extractCoords(geometry) {
  if (!geometry || !geometry.coordinates) return null;
  if (geometry.type === "Point") {
    const [lng, lat] = geometry.coordinates;
    return Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null;
  }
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

function hasOriginalAddress(p) {
  const streetAndNo = [p["addr:street"], p["addr:housenumber"]].filter(Boolean).join(" ").trim();
  return Boolean(streetAndNo || (p["addr:full"] || p["addr:place"] || "").trim());
}

function formatNominatimAddress(data) {
  const a = data?.address;
  if (!a) return null;

  const street = a.road || a.pedestrian || a.footway || a.square || a.path || a.cycleway;
  if (street) {
    return a.house_number ? `${street} ${a.house_number}` : street;
  }

  // Fallback pentru restaurante din parcuri, mall-uri sau zone pietonale fără nume de stradă
  const place = a.mall || a.retail || a.park || a.building || a.suburb || a.neighbourhood || a.quarter;
  if (place) return place;

  if (data.display_name) {
    return data.display_name.split(",").slice(0, 2).join(",").trim();
  }
  return null;
}

async function reverseGeocode(lat, lng, attempt = 1) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "CraveApp-GIS-Project/1.0 (Bucharest restaurants)",
      "Accept-Language": "ro"
    }
  });

  if (res.status === 429 && attempt < 3) {
    await sleep(3000);
    return reverseGeocode(lat, lng, attempt + 1);
  }
  if (!res.ok) return null;

  const data = await res.json();
  return formatNominatimAddress(data);
}

function sqlText(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

const geojson = JSON.parse(fs.readFileSync(INPUT_PATH, "utf8"));
const missing = [];
const seen = new Set();

for (const feature of geojson.features || []) {
  const p = feature.properties || {};
  const name = (p.name || "").trim();
  if (!name || hasOriginalAddress(p)) continue;

  const coords = extractCoords(feature.geometry);
  if (!coords) continue;

  const osmId = extractOsmId(feature);
  if (osmId) {
    if (seen.has(osmId)) continue;
    seen.add(osmId);
  }

  missing.push({ osmId, name, lng: coords[0], lat: coords[1] });
}

console.log(`Găsite ${missing.length} restaurante fără adresă. Încep reverse geocoding (~${Math.ceil((missing.length * 1.15) / 60)} min)...`);

const updates = ["-- Adrese completate prin reverse geocoding (OpenStreetMap Nominatim)\n"];
let found = 0;
let failed = 0;

function saveFile() {
  fs.writeFileSync(OUTPUT_PATH, updates.join("\n"), "utf8");
}

for (let i = 0; i < missing.length; i++) {
  const item = missing[i];
  try {
    const addr = await reverseGeocode(item.lat, item.lng);
    if (addr) {
      const whereClause = item.osmId
        ? `osm_id = ${item.osmId}`
        : `name = ${sqlText(item.name)}`;
      updates.push(`update public.restaurants set address = ${sqlText(addr)} where ${whereClause} and address is null;`);
      found++;
    } else {
      failed++;
    }
  } catch (err) {
    console.warn(`Eroare la ${item.name}:`, err.message);
    failed++;
  }

  if ((i + 1) % 20 === 0 || i === missing.length - 1) {
    console.log(`Progres: ${i + 1}/${missing.length} (găsite: ${found}, negăsite: ${failed})`);
    saveFile();
  }

  // Respectă limita Nominatim de max 1 cerere / secundă
  await sleep(1100);
}

console.log(`\nGata! Fișier generat: ${OUTPUT_PATH}`);