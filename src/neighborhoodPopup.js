import PopupTemplate from "@arcgis/core/PopupTemplate";

export function setupNeighborhoodPopup(neighborhoodsLayer, restaurantsLayer) {
  neighborhoodsLayer.outFields = ["*"];
  neighborhoodsLayer.popupTemplate = new PopupTemplate({
    title: "",
    outFields: ["*"],
    actions: [],
    overwriteActions: true,
    content: async ({ graphic }) => {
      // cate restaurante sunt in cartier
      const count = await restaurantsLayer.queryFeatureCount({
        geometry: graphic.geometry,
        spatialRelationship: "intersects"
      });
      const div = document.createElement("div");
      div.className = "crave-popup";
      div.innerHTML = `
        <button class="crave-popup__close" data-action="inchide" aria-label="Închide">✕</button>
        <h2 class="crave-popup__title">${graphic.attributes.name}</h2>
        <div class="crave-popup__chips"><span class="chip">Cartier</span></div>
        <p class="crave-popup__row">🍽 ${count} ${count === 1 ? "restaurant" : "restaurante"} în cartier</p>`;
      div.querySelector("[data-action]").onclick = () =>
        document.dispatchEvent(new CustomEvent("crave-action", { detail: { action: "inchide" } }));
      return div;
    }
  });
}