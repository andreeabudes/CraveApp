import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
import GroupLayer from "@arcgis/core/layers/GroupLayer";
import MediaLayer from "@arcgis/core/layers/MediaLayer";
import ImageElement from "@arcgis/core/layers/support/ImageElement";
import ExtentAndRotationGeoreference from "@arcgis/core/layers/support/ExtentAndRotationGeoreference";
import Extent from "@arcgis/core/geometry/Extent";

//gradient
const canvas = document.createElement("canvas");
canvas.width = 512;
canvas.height = 512;
const ctx = canvas.getContext("2d");

const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
gradient.addColorStop(0, "#eba8cb");
gradient.addColorStop(0.35, "#e78ab7");
gradient.addColorStop(0.70, "#F10291");
gradient.addColorStop(1, "#89235B");

ctx.fillStyle = gradient;
ctx.fillRect(0, 0, canvas.width, canvas.height);

const gradientLayer = new MediaLayer({
  blendMode: "source-in",
  source: [
    new ImageElement({
      image: canvas.toDataURL(),
      georeference: new ExtentAndRotationGeoreference({
        extent: new Extent({
          xmin: 25.94,
          ymin: 44.32,
          xmax: 26.25,
          ymax: 44.55,
          spatialReference: { wkid: 4326 }
        })
      })
    })
  ]
});

//poligoane
const neighborhoodsLayer = new GeoJSONLayer({
  url: "/cartiere.geojson",
  title: "Cartiere București",
  effect: "bloom(0.2, 0.5px, 0.15)",
  popupTemplate: {
    title: "Cartier: {name}"
  },
  renderer: {
    type: "simple",
    symbol: {
      type: "simple-fill",
      color: [236, 72, 153, 1],
      outline: { color: [236, 72, 153, 0.85], width: 1.5 }
    }
  }
});

const neighborhoodsGroup = new GroupLayer({
  layers: [neighborhoodsLayer, gradientLayer],
  opacity: 0.53
});

//contur poligon vizibil
const neighborhoodsOutlineLayer = new GeoJSONLayer({
  url: "/cartiere.geojson",
  popupEnabled: false,
  renderer: {
    type: "simple",
    symbol: {
      type: "simple-fill",
      color: [0, 0, 0, 0],
      outline: {
        color: [200, 243, 242, 0.5],
        width: 1.5
      }
    }
  }
}); //gradient end

export { neighborhoodsGroup, neighborhoodsOutlineLayer };