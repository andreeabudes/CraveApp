import GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import Graphic from "@arcgis/core/Graphic";
import Point from "@arcgis/core/geometry/Point";
import Circle from "@arcgis/core/geometry/Circle";
import { supabase } from "./supabaseClient.js";

export const radiusLayer = new GraphicsLayer({
  title: "Zonă căutare (rază)",
  listMode: "hide"
});

export function formatDistance(meters) {
  if (meters == null || Number.isNaN(meters)) return "";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function clearRadiusSearch() {
  radiusLayer.removeAll();
}

export async function runRadiusSearch(view, { lat, lng, radiusKm }) {
  const { data, error } = await supabase.rpc("restaurants_within_radius", {
    user_lat: lat,
    user_lng: lng,
    radius_km: radiusKm
  });

  if (error) {
    console.error("Eroare căutare pe rază (PostGIS):", error);
    return { ids: [], distanceById: new Map() };
  }

  const center = new Point({ longitude: lng, latitude: lat });
  const circle = new Circle({
    center,
    radius: radiusKm,
    radiusUnit: "kilometers",
    geodesic: true
  });

  radiusLayer.removeAll();
  radiusLayer.addMany([
    new Graphic({
      geometry: circle,
      symbol: {
        type: "simple-fill",
        color: [224, 33, 138, 0.12],
        outline: { color: "#5c1034", width: 2, style: "dash" }
      }
    }),
    new Graphic({
      geometry: center,
      symbol: {
        type: "simple-marker",
        color: "#e0218a",
        size: "12px",
        outline: { color: "#ffffff", width: 2 }
      }
    })
  ]);

  if (circle.extent) {
    await view.goTo(circle.extent.expand(1.25));
  }

  const distanceById = new Map();
  const ids = [];
  for (const row of data || []) {
    const id = Number(row.id);
    ids.push(id);
    distanceById.set(id, Number(row.distance_m));
  }

  return { ids, distanceById };
}