import "@arcgis/core/assets/esri/themes/light/main.css";
import "./style.css";
import esriConfig from "@arcgis/core/config";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";
import { neighborhoodsGroup, neighborhoodsOutlineLayer } from "./neighbourhoods.js";
import { restaurantsLayer } from "./restaurants.js";

esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

//debug afiseaza orice eroare direct pe ecran
window.addEventListener("error", (event) => {
  const errBox = document.createElement("div");
  errBox.style.cssText = "position:fixed;top:0;left:0;right:0;background:#d90429;color:#fff;padding:12px;z-index:9999;font-family:monospace;";
  errBox.textContent = `Eroare în ${event.filename?.split("/").pop()}:${event.lineno} -> ${event.message}`;
  document.body.appendChild(errBox);
});

const map = new Map({ basemap: "arcgis/streets" });

new MapView({
  container: "viewDiv",
  map,
  center: [26.1025, 44.4268],
  zoom: 12
});

map.addMany([neighborhoodsGroup, neighborhoodsOutlineLayer, restaurantsLayer]);