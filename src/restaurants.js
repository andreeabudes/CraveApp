import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";

const restaurantsLayer = new GeoJSONLayer({
  url: "/restaurante_1.geojson",
  title: "Restaurante București",
  effect: "bloom(0.8, 0.5px, 0.15)",
  popupTemplate: {
    title: "{name}",
    content: "Adresă: {addr:street} {addr:housenumber}<br>Program: {opening_hours}"
  },
  renderer: {
    type: "simple",
    symbol: {
      type: "simple-marker",
      color: "#5c1034",
      size: "8px",
      outline: { color: "#e6b7cd", width: 1.5 }
    }
  }
});

export { restaurantsLayer };