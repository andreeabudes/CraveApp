import "@arcgis/core/assets/esri/themes/light/main.css";
import "@fontsource/bricolage-grotesque/800.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/700.css";
import "./style.css";
import esriConfig from "@arcgis/core/config";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";
import Popup from "@arcgis/core/widgets/Popup";
import { setupNeighborhoodPopup } from "./neighborhoodPopup.js";
import { setupMapClick } from "./mapClick.js";
import { neighborhoodsGroup, neighborhoodsOutlineLayer } from "./neighbourhoods.js";
import { restaurantsLayer } from "./restaurants.js";
import { setupLayout } from "./layout.js";
import { setupWidgets } from "./widgets.js";
import { setupFilters, applyFilters } from "./filters.js";
import { refreshResults } from "./resultsList.js";
import { showDetails } from "./detailsPanel.js";
import { setupPages, loadProfilePage } from "./pages.js";
import { showRecommendation } from "./recommendation.js";
import { toggleFavorite } from "./favoriteButton.js";

esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

//debug afiseaza orice eroare direct pe ecran
window.addEventListener("error", (event) => {
  const errBox = document.createElement("div");
  errBox.style.cssText = "position:fixed;top:0;left:0;right:0;background:#d90429;color:#fff;padding:12px;z-index:9999;font-family:monospace;";
  errBox.textContent = `Eroare în ${event.filename?.split("/").pop()}:${event.lineno} -> ${event.message}`;
  document.body.appendChild(errBox);
});

const map = new Map({ basemap: "arcgis/streets" });

const view = new MapView({
  container: "viewDiv",
  map,
  center: [26.1025, 44.4268],
  zoom: 12,
  popup: new Popup({
    dockEnabled: false,
    dockOptions: { buttonEnabled: false },
    visibleElements: { heading: false, closeButton: false, collapseButton: false, featureNavigation: false, actionBar: false }
  })
})

map.addMany([neighborhoodsGroup, neighborhoodsOutlineLayer, restaurantsLayer]);

setupPages();
setupLayout((page) => {
  if (page === "profil") loadProfilePage();
  // primul lucru dupa login: recomandarea zilei
  if (page === "harta" && sessionStorage.getItem("crave.showRecommendation")) {
    sessionStorage.removeItem("crave.showRecommendation");
    showRecommendation(view, restaurantsLayer);
  }
});
setupWidgets(view, restaurantsLayer);

const neighborhoodsLayer = neighborhoodsGroup.layers.find((layer) => layer.title === "Cartiere București");
setupNeighborhoodPopup(neighborhoodsLayer, restaurantsLayer);
setupMapClick(view, restaurantsLayer, neighborhoodsLayer);

// filtre - layer + lista din stânga
setupFilters(async (filters) => {
  applyFilters(restaurantsLayer, filters);
  await refreshResults(view, restaurantsLayer);
});
restaurantsLayer.when(() => refreshResults(view, restaurantsLayer));

// butoanele din popup
document.addEventListener("crave-action", async (event) => {
  const { action, graphic, button } = event.detail;
  if (action === "detalii") showDetails(graphic.attributes);
  if (action === "recenzie") showDetails(graphic.attributes, { focusReview: true });
  if (action === "favorit") await toggleFavorite(button, graphic);
  if (action === "inchide") view.closePopup();
});