// filtrele din panoul din stanga: rating minim, pret, program, raza, poligon.
import { parseHoursObject } from "./format.js";

const PRICES = [
  { value: 1, label: "Ieftin" },
  { value: 2, label: "Mediu" },
  { value: 3, label: "Scump" }
];

const JS_DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function toMinutes(timeStr) {
  const [h, m] = String(timeStr).split(":").map(Number);
  return h * 60 + (m || 0);
}

export function isOpenNow(openingHours, now = new Date()) {
  const schedule = parseHoursObject(openingHours);
  if (!schedule) return false;

  const dayIdx = now.getDay();
  const todayKey = JS_DAY_KEYS[dayIdx];
  const yesterdayKey = JS_DAY_KEYS[(dayIdx + 6) % 7];
  const currentMin = now.getHours() * 60 + now.getMinutes();

  const today = schedule[todayKey];
  if (Array.isArray(today) && today.length === 2) {
    const open = toMinutes(today[0]);
    const close = toMinutes(today[1]);
    if (close > open) {
      if (currentMin >= open && currentMin < close) return true;
    } else {
      if (currentMin >= open) return true;
    }
  }

  const yesterday = schedule[yesterdayKey];
  if (Array.isArray(yesterday) && yesterday.length === 2) {
    const yOpen = toMinutes(yesterday[0]);
    const yClose = toMinutes(yesterday[1]);
    if (yClose <= yOpen && yClose > 0 && currentMin < yClose) return true;
  }

  return false;
}

export function setupFilters(
  onChange,
  { onPickOnMap, onUseMyLocation, onDrawPolygon, onClearPolygon, onReset } = {}
) {
  const el = document.getElementById("filters");
  el.innerHTML = `
    <form class="filters" id="filtersForm">
      <h2 class="filters__title">Filtre</h2>

      <div class="filters__group">
        <span class="filters__label">Rating minim</span>
        <div class="stars" id="stars">
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star" data-value="${n}" aria-label="${n} stele">★</button>`).join("")}
        </div>
      </div>

      <div class="filters__group">
        <span class="filters__label">Preț</span>
        <div class="price-options">
          ${PRICES.map((p) => `
            <label class="price-option">
              <input type="checkbox" name="price" value="${p.value}" />
              <span>${p.label}</span>
            </label>`).join("")}
        </div>
      </div>

      <label class="switch">
        <input type="checkbox" id="openNow" />
        <span class="switch__track"></span>
        Deschis acum
      </label>

      <div class="filters__group">
        <span class="filters__label">Rază: <b id="radiusValue">2 km</b></span>
        <input type="range" id="radiusKm" min="0.5" max="10" step="0.5" value="2" />
        <div class="filters__buttons" style="margin-top: 8px;">
          <button type="button" class="btn btn--ghost" id="pickRadiusCenter">📍 Punct pe hartă</button>
          <button type="button" class="btn btn--ghost" id="useMyLocation">🎯 Locația mea</button>
        </div>
        <small id="radiusStatus" style="display:block;margin-top:6px;opacity:0.75;font-size:12px;">
          Alege un punct pentru căutare pe rază
        </small>
      </div>

      <div class="filters__group">
        <span class="filters__label">Zonă (poligon / cartier)</span>
        <div class="filters__buttons">
          <button type="button" class="btn btn--ghost" id="drawPolygon">✏️ Desenează zonă</button>
          <button type="button" class="btn btn--ghost" id="clearPolygon">✕ Șterge zona</button>
        </div>
        <small id="polygonStatus" style="display:block;margin-top:6px;opacity:0.75;font-size:12px;">
          Desenează o zonă sau alege un cartier de pe hartă
        </small>
      </div>

      <div class="filters__buttons">
        <button type="submit" class="btn">Filtrează</button>
        <button type="button" class="btn btn--ghost" id="resetFilters">Resetează</button>
      </div>
    </form>`;

  let minRating = 0;
  const stars = el.querySelectorAll(".star");
  const paintStars = () => stars.forEach((s) => s.classList.toggle("on", Number(s.dataset.value) <= minRating));
  stars.forEach((star) => {
    star.onclick = () => {
      const value = Number(star.dataset.value);
      minRating = minRating === value ? 0 : value;
      paintStars();
    };
  });

  const radius = el.querySelector("#radiusKm");
  radius.oninput = () => (el.querySelector("#radiusValue").textContent = `${radius.value} km`);

  const form = el.querySelector("#filtersForm");
  const currentFilters = () => {
    const checked = [...form.querySelectorAll("[name=price]:checked")].map((c) => Number(c.value));
    return {
      minRating,
      prices: checked.length ? checked : [1, 2, 3],
      openNow: form.querySelector("#openNow").checked,
      radiusKm: Number(radius.value)
    };
  };

  const setRadiusStatus = (text) => {
    const statusEl = el.querySelector("#radiusStatus");
    if (statusEl) statusEl.textContent = text;
  };

  const setPolygonStatus = (text) => {
    const statusEl = el.querySelector("#polygonStatus");
    if (statusEl) statusEl.textContent = text;
  };

  el.querySelector("#pickRadiusCenter").onclick = () => onPickOnMap?.(currentFilters(), setRadiusStatus);
  el.querySelector("#useMyLocation").onclick = () => onUseMyLocation?.(currentFilters(), setRadiusStatus);
  el.querySelector("#drawPolygon").onclick = () => onDrawPolygon?.(setPolygonStatus);
  el.querySelector("#clearPolygon").onclick = () => onClearPolygon?.(setPolygonStatus);

  form.onsubmit = (event) => {
    event.preventDefault();
    onChange(currentFilters());
  };

  // aduce filtrele la valorile initiale (butonul "Reseteaza" si schimbarea contului)
  const reset = () => {
    form.reset();
    minRating = 0;
    paintStars();
    el.querySelector("#radiusValue").textContent = "2 km";
    setRadiusStatus("Alege un punct pentru căutare pe rază");
    setPolygonStatus("Desenează o zonă sau alege un cartier de pe hartă");
    onReset?.();
    return onChange(currentFilters());
  };

  el.querySelector("#resetFilters").onclick = reset;

  return { currentFilters, setRadiusStatus, setPolygonStatus, reset };
}

export async function applyFilters(
  layer,
  { minRating, prices, openNow },
  { radiusIds = null, polygonGeometry = null } = {}
) {
  layer.definitionExpression = null;

  const has = (name) => layer.fields.some((f) => f.name === name);
  const conditions = [];

  if (minRating > 0 && has("avg_rating")) conditions.push(`avg_rating >= ${minRating}`);
  if (prices.length < 3 && has("price_level")) conditions.push(`price_level IN (${prices.join(",") || 0})`);

  let allowedIds = null;
  const intersect = (ids) => {
    if (allowedIds === null) {
      allowedIds = ids;
    } else {
      const set = new Set(ids);
      allowedIds = allowedIds.filter((id) => set.has(id));
    }
  };

  if (openNow) {
    const { features } = await layer.queryFeatures({
      where: "1=1",
      outFields: ["id", "opening_hours"],
      returnGeometry: false
    });
    const openIds = features
      .filter((f) => isOpenNow(f.attributes.opening_hours))
      .map((f) => f.attributes.id);
    intersect(openIds);
  }

  if (polygonGeometry) {
    const { features } = await layer.queryFeatures({
      where: "1=1",
      geometry: polygonGeometry,
      spatialRelationship: "intersects",
      outFields: ["id"],
      returnGeometry: false
    });
    intersect(features.map((f) => f.attributes.id));
  }

  if (radiusIds !== null) intersect(radiusIds);

  if (allowedIds !== null) {
    conditions.push(allowedIds.length ? `id IN (${allowedIds.join(",")})` : "1 = 0");
  }

  layer.definitionExpression = conditions.join(" AND ") || null;
}