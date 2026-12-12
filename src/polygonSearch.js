import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import Graphic from "@arcgis/core/Graphic";
import SketchViewModel from "@arcgis/core/widgets/Sketch/SketchViewModel";

export const polygonLayer = new GraphicsLayer({
  title: "Zonă filtrată (poligon)",
  listMode: "hide"
});

const POLYGON_SYMBOL = {
  type: "simple-fill",
  color: [92, 16, 52, 0.16],
  outline: { color: "#5c1034", width: 2.5 }
};

export function setupPolygonSearch(view, { onPolygonDrawn, onCancel } = {}) {
  const sketchVM = new SketchViewModel({
    view,
    layer: polygonLayer,
    polygonSymbol: POLYGON_SYMBOL,
    defaultCreateOptions: { hasZ: false }
  });

  function stopDrawMode() {
    if (view.container) view.container.style.cursor = "";
    setTimeout(() => {
      view.cravePickMode = false;
    }, 0);
  }

  sketchVM.on("create", (event) => {
    if (event.state === "complete") {
      stopDrawMode();
      onPolygonDrawn?.(event.graphic.geometry);
    } else if (event.state === "cancel") {
      stopDrawMode();
      onCancel?.();
    }
  });

  function startDrawing() {
    view.closePopup();
    polygonLayer.removeAll();
    view.cravePickMode = true;
    if (view.container) view.container.style.cursor = "crosshair";
    sketchVM.create("polygon");
  }

  function cancelDrawing() {
    if (sketchVM.state === "active") {
      sketchVM.cancel();
    }
    stopDrawMode();
  }

  async function showPolygon(geometry) {
    polygonLayer.removeAll();
    polygonLayer.add(new Graphic({ geometry, symbol: POLYGON_SYMBOL }));
    if (geometry.extent) {
      await view.goTo(geometry.extent.expand(1.2));
    }
  }

  function clearPolygon() {
    cancelDrawing();
    polygonLayer.removeAll();
  }

  return { startDrawing, cancelDrawing, showPolygon, clearPolygon };
}