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
import { restaurantsLayer, restaurantsReady } from "./restaurants.js";
import { radiusLayer, runRadiusSearch, clearRadiusSearch } from "./radiusSearch.js";
import { polygonLayer, setupPolygonSearch } from "./polygonSearch.js";
import { setupLayout } from "./layout.js";
import { setupWidgets } from "./widgets.js";
import { setupFilters, applyFilters } from "./filters.js";
import { refreshResults } from "./resultsList.js";
import { showDetails, closeDetails } from "./detailsPanel.js";
import { setupPages, loadProfilePage } from "./pages.js";
import { showRecommendation } from "./recommendation.js";
import { toggleFavorite } from "./favoriteButton.js";
import { initAuth } from "./api.js";
import { safeSession } from "./safeStorage.js";

esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

window.addEventListener("error", (event) => {
  const errBox = document.createElement("div");
  errBox.style.cssText = "position:fixed;top:0;left:0;right:0;background:#d90429;color:#fff;padding:12px;z-index:9999;font-family:monospace;";
  errBox.textContent = `Eroare în ${event.filename?.split("/").pop()}:${event.lineno} -> ${event.message}`;
  document.body.appendChild(errBox);
});

const map = new Map({ basemap: "arcgis/streets" });
const INITIAL_VIEW = { center: [26.1025, 44.4268], zoom: 12 };

const view = new MapView({
  container: "viewDiv",
  map,
  ...INITIAL_VIEW,
  popup: new Popup({
    dockEnabled: false,
    dockOptions: { buttonEnabled: false },
    visibleElements: { heading: false, closeButton: false, collapseButton: false, featureNavigation: false, actionBar: false }
  })
});

map.addMany([neighborhoodsGroup, neighborhoodsOutlineLayer, polygonLayer, radiusLayer, restaurantsLayer]);

// Paginile se afiseaza doar dupa ce stim daca exista o sesiune Supabase salvata
initAuth().finally(() => {
  setupPages();
  setupLayout((page) => {
    if (page === "profil") loadProfilePage();
    if (page === "harta" && safeSession.get("crave.showRecommendation")) {
      safeSession.remove("crave.showRecommendation");
      restaurantsReady.then(() => showRecommendation(view, restaurantsLayer));
    }
  });
});
const widgets = setupWidgets(view, restaurantsLayer);

const neighborhoodsLayer = neighborhoodsGroup.layers.find((layer) => layer.title === "Cartiere București");
setupNeighborhoodPopup(neighborhoodsLayer, restaurantsLayer);
setupMapClick(view, restaurantsLayer, neighborhoodsLayer);

// stare filtre spatiale (raza si poligon)
let radiusCenter = null;
let activePolygon = null;
let pickClickHandle = null;

function cancelPickMode() {
  pickClickHandle?.remove();
  pickClickHandle = null;
  view.cravePickMode = false;
  if (view.container) view.container.style.cursor = "";
}

async function runAllFilters(filters) {
  let radiusIds = null;
  let distanceById = null;

  if (radiusCenter) {
    const res = await runRadiusSearch(view, {
      lat: radiusCenter.lat,
      lng: radiusCenter.lng,
      radiusKm: filters.radiusKm
    });
    radiusIds = res.ids;
    distanceById = res.distanceById;
  }

  await applyFilters(restaurantsLayer, filters, {
    radiusIds,
    polygonGeometry: activePolygon
  });
  await refreshResults(view, restaurantsLayer, distanceById);
}

const polygonApi = setupPolygonSearch(view, {
  async onPolygonDrawn(geometry) {
    radiusCenter = null;
    clearRadiusSearch();
    filtersApi.setRadiusStatus("Alege un punct pentru căutare pe rază");

    activePolygon = geometry;
    filtersApi.setPolygonStatus("Zonă desenată activă");
    await runAllFilters(filtersApi.currentFilters());
  },
  onCancel() {
    if (!activePolygon) {
      filtersApi.setPolygonStatus("Desenează o zonă sau alege un cartier de pe hartă");
    }
  }
});

const filtersApi = setupFilters(runAllFilters, {
  onPickOnMap(_filters, setStatus) {
    polygonApi.cancelDrawing();
    cancelPickMode();
    view.cravePickMode = true;
    view.container.style.cursor = "crosshair";
    setStatus("Dă click pe hartă pentru a alege centrul...");
    document.getElementById("sidebar").classList.remove("open");

    pickClickHandle = view.on("click", async (event) => {
      event.stopPropagation();
      view.closePopup();
      pickClickHandle?.remove();
      pickClickHandle = null;
      if (view.container) view.container.style.cursor = "";
      setTimeout(() => {
        view.cravePickMode = false;
      }, 0);

      activePolygon = null;
      polygonApi.clearPolygon();
      filtersApi.setPolygonStatus("Desenează o zonă sau alege un cartier de pe hartă");

      radiusCenter = { lat: event.mapPoint.latitude, lng: event.mapPoint.longitude };
      setStatus(`Punct activ (${radiusCenter.lat.toFixed(4)}, ${radiusCenter.lng.toFixed(4)})`);
      await runAllFilters(filtersApi.currentFilters());
    });
  },

  onUseMyLocation(_filters, setStatus) {
    polygonApi.cancelDrawing();
    cancelPickMode();
    if (!navigator.geolocation) {
      setStatus("Browserul nu suportă localizarea. Alege punct pe hartă.");
      return;
    }
    setStatus("Se obține locația...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        activePolygon = null;
        polygonApi.clearPolygon();
        filtersApi.setPolygonStatus("Desenează o zonă sau alege un cartier de pe hartă");

        radiusCenter = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setStatus(`Locația ta (${radiusCenter.lat.toFixed(4)}, ${radiusCenter.lng.toFixed(4)})`);
        await runAllFilters(filtersApi.currentFilters());
      },
      () => setStatus("Nu s-a putut obține locația. Folosește „Punct pe hartă”.")
    );
  },

  onDrawPolygon(setStatus) {
    cancelPickMode();
    setStatus("Click pe hartă pentru colțuri, dublu-click ca să închizi zona...");
    document.getElementById("sidebar").classList.remove("open");
    polygonApi.startDrawing();
  },

  async onClearPolygon(setStatus) {
    activePolygon = null;
    polygonApi.clearPolygon();
    setStatus("Desenează o zonă sau alege un cartier de pe hartă");
    await runAllFilters(filtersApi.currentFilters());
  },

  onReset() {
    cancelPickMode();
    radiusCenter = null;
    activePolygon = null;
    clearRadiusSearch();
    polygonApi.clearPolygon();
  }
});

restaurantsReady.then(() => refreshResults(view, restaurantsLayer));

// La login / delogare harta revine la starea initiala
async function resetMapState() {
  view.closePopup();
  closeDetails();
  polygonApi.cancelDrawing();
  widgets.search.clear();
  document.querySelector(".recommendation")?.remove();
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("listPanel").classList.remove("open");
  view.goTo(INITIAL_VIEW, { animate: false }).catch(() => {});
  await restaurantsReady;
  await filtersApi.reset();
}

document.addEventListener("crave-session-changed", () => {
  resetMapState().catch((err) => console.error(err));
});

document.addEventListener("crave-action", async (event) => {
  const { action, graphic, button } = event.detail;
  if (action === "detalii") showDetails(graphic.attributes);
  if (action === "recenzie") showDetails(graphic.attributes, { focusReview: true });
  if (action === "favorit") await toggleFavorite(button, graphic);
  if (action === "inchide") view.closePopup();

  if (action === "filtreaza-cartier") {
    view.closePopup();
    cancelPickMode();
    radiusCenter = null;
    clearRadiusSearch();
    filtersApi.setRadiusStatus("Alege un punct pentru căutare pe rază");

    activePolygon = graphic.geometry;
    await polygonApi.showPolygon(graphic.geometry);
    filtersApi.setPolygonStatus(`Cartier activ: ${graphic.attributes.name}`);
    await runAllFilters(filtersApi.currentFilters());
  }
});