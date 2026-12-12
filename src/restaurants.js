import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import PopupTemplate from "@arcgis/core/PopupTemplate";
import Graphic from "@arcgis/core/Graphic";
import Point from "@arcgis/core/geometry/Point";
import { supabase } from "./supabaseClient.js";
import { cuisineList, hoursLines, address, price } from "./format.js";
import { isFavorite } from "./api.js";
import { HEART_EMPTY, HEART_FULL } from "./favoriteButton.js";

async function popupContent({ graphic }) {
  const a = graphic.attributes;
  const chips = cuisineList(a.cuisine).map((c) => `<span class="chip">${c}</span>`).join("");
  const hours = hoursLines(a.opening_hours).map((h) => `<li>${h}</li>`).join("");
  const favorite = await isFavorite(a.id);
  const ratingText = a.review_count > 0 ? `${a.avg_rating} (${a.review_count})` : "fără rating încă";

  const div = document.createElement("div");
  div.className = "crave-popup";
  div.innerHTML = `
    <button class="crave-popup__close" data-action="inchide" aria-label="Închide">✕</button>
    <h2 class="crave-popup__title">${a.name ?? "Restaurant"}</h2>
    <div class="crave-popup__actions">
      <button data-action="detalii">ⓘ Detalii și recenzii</button>
      <button data-action="favorit" class="${favorite ? "is-favorite" : ""}">
        ${favorite ? HEART_FULL : HEART_EMPTY} <span>${favorite ? "Salvat" : "Favorit"}</span>
      </button>
      <button data-action="recenzie">✎ Recenzie</button>
    </div>
    ${chips ? `<div class="crave-popup__chips">${chips}</div>` : ""}
    <p class="crave-popup__row">📍 ${address(a) || "Adresă necunoscută"}</p>
    <div class="crave-popup__row">🕒 ${hours ? `<ul class="crave-popup__hours">${hours}</ul>` : "Program necunoscut"}</div>
    <div class="crave-popup__footer">
      <span>★ ${ratingText}</span>
      <span class="crave-popup__price">${price(a.price_level) || "preț –"}</span>
    </div>`;

  div.querySelectorAll("[data-action]").forEach((button) => {
    button.onclick = () =>
      document.dispatchEvent(
        new CustomEvent("crave-action", { detail: { action: button.dataset.action, graphic, button } })
      );
  });
  return div;
}

const restaurantsLayer = new FeatureLayer({
  source: [],
  objectIdField: "objectid",
  geometryType: "point",
  spatialReference: { wkid: 4326 },
  fields: [
    { name: "objectid", type: "oid" },
    { name: "id", type: "integer" },
    { name: "osm_id", type: "double" },
    { name: "name", type: "string" },
    { name: "address", type: "string" },
    { name: "cuisine", type: "string" },
    { name: "price_level", type: "integer" },
    { name: "opening_hours", type: "string" },
    { name: "phone", type: "string" },
    { name: "website", type: "string" },
    { name: "avg_rating", type: "double" },
    { name: "review_count", type: "integer" }
  ],
  title: "Restaurante București",
  outFields: ["*"],
  effect: "bloom(0.8, 0.5px, 0.15)",
  popupTemplate: new PopupTemplate({
    title: "",
    outFields: ["*"],
    content: popupContent,
    actions: [],
    overwriteActions: true
  }),
  renderer: {
    type: "simple",
    label: "Restaurant",
    symbol: {
      type: "simple-marker",
      color: "#5c1034",
      size: "8px",
      outline: { color: "#e6b7cd", width: 1.5 }
    }
  }
});

async function loadRestaurants() {
  const { data, error } = await supabase.rpc("get_restaurants_geojson");
  if (error) {
    console.error("Eroare la încărcarea restaurantelor din Supabase:", error);
    return;
  }

  const graphics = (data?.features || [])
    .filter((f) => f.geometry?.coordinates?.length >= 2)
    .map((f) => {
      const [longitude, latitude] = f.geometry.coordinates;
      const p = f.properties || {};
      return new Graphic({
        geometry: new Point({ longitude, latitude }),
        attributes: {
          id: p.id,
          osm_id: p.osm_id ?? null,
          name: p.name ?? "Restaurant",
          address: p.address ?? null,
          cuisine: p.cuisine ?? null,
          price_level: p.price_level ?? null,
          opening_hours: p.opening_hours ?? null,
          phone: p.phone ?? null,
          website: p.website ?? null,
          avg_rating: Number(p.avg_rating ?? 0),
          review_count: Number(p.review_count ?? 0)
        }
      });
    });

  if (graphics.length) {
    await restaurantsLayer.load();
    await restaurantsLayer.applyEdits({ addFeatures: graphics });
  }
}

export const restaurantsReady = loadRestaurants();
export { restaurantsLayer };