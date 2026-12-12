import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
import PopupTemplate from "@arcgis/core/PopupTemplate";
import { cuisineList, hoursLines, address, price } from "./format.js";
import { isFavorite } from "./api.js";
import { HEART_EMPTY, HEART_FULL } from "./favoriteButton.js";

async function popupContent({ graphic }) {
  const a = graphic.attributes;
  const chips = cuisineList(a.cuisine).map((c) => `<span class="chip">${c}</span>`).join("");
  const hours = hoursLines(a.opening_hours).map((h) => `<li>${h}</li>`).join("");
  const favorite = await isFavorite(graphic.getObjectId());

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
      <span>★ ${a.avg_rating ?? "fără rating încă"}</span>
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

const restaurantsLayer = new GeoJSONLayer({
  url: "/restaurante_1.geojson",
  title: "Restaurante București",
  outFields: ["*"],
  effect: "bloom(0.8, 0.5px, 0.15)",
  popupTemplate: new PopupTemplate({
    title: "", // titlul e în conținut, ca să-l putem face mare și cu alt font
    outFields: ["*"],
    content: popupContent,
    actions: [], // butoanele sunt în conținut, sub titlu
    overwriteActions: true // ascunde și butonul implicit „Transfocare la”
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

export { restaurantsLayer };