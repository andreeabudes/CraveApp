import "@arcgis/core/assets/esri/themes/light/main.css";
import "./style.css";
import esriConfig from "@arcgis/core/config";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";

esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

const map = new Map({ basemap: "arcgis/streets" });

new MapView({
  container: "viewDiv",
  map,
  center: [26.1025, 44.4268],
  zoom: 12
});