// Recomandarea zilei: dupa login apare un card in forma de inima
import { getRecommendationOfTheDay } from "./api.js";

const HEART_SVG = `
  <svg viewBox="0 0 380 350" aria-hidden="true">
    <path d="M190 335 C 120 285, 10 215, 10 115 C 10 55, 55 12, 112 12 C 150 12, 176 32, 190 58
             C 204 32, 230 12, 268 12 C 325 12, 370 55, 370 115 C 370 215, 260 285, 190 335 Z"
          fill="#f8c8dc" stroke="#5c1034" stroke-width="5" stroke-linejoin="round" />
  </svg>`;

export async function showRecommendation(view, layer) {
  const recommendation = await getRecommendationOfTheDay();
  await layer.when();
  const { features } = await layer.queryFeatures({
    where: `name = '${recommendation.name.replace(/'/g, "''")}'`,
    outFields: ["*"],
    returnGeometry: true
  });
  const feature = features[0];
  if (!feature) return;
  const a = feature.attributes;

  document.querySelector(".recommendation")?.remove();
  const card = document.createElement("div");
  card.className = "recommendation";
  card.innerHTML = `
    ${HEART_SVG}
    <button class="close" aria-label="Închide">✕</button>
    <div class="content">
      <p class="label">Recomandarea zilei</p>
      <h2>${a.name}</h2>
      <p class="info">${a.cuisine ?? ""}<br>${a.opening_hours ?? ""}</p>
      <button class="btn" id="seeRecommendation">Vezi pe hartă</button>
    </div>`;
  document.getElementById("page-harta").appendChild(card);

  card.querySelector(".close").onclick = () => card.remove();
  card.querySelector("#seeRecommendation").onclick = async () => {
    card.remove();
    await view.goTo({ target: feature, zoom: 16 });
    view.openPopup({ features: [feature], location: feature.geometry });
  };
}