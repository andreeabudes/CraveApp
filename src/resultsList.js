// click pe un restaurant - harta se duce la el si se deschide popup-ul
import { cuisineList, hoursLines, address } from "./format.js";

export async function refreshResults(view, layer) {
  const where = layer.definitionExpression || "1=1";
  const { features } = await layer.queryFeatures({
    where,
    outFields: ["*"],
    returnGeometry: true,
    orderByFields: ["name"],
    num: 50
  });
  const count = await layer.queryFeatureCount({ where });

  document.getElementById("resultsCount").textContent = `(${count})`;
  const list = document.getElementById("resultsList");
  list.innerHTML = "";
  features
    .filter((f) => f.attributes.name)
    .forEach((feature) => {
      const a = feature.attributes;
      const chips = cuisineList(a.cuisine).slice(0, 3).map((c) => `<span class="chip">${c}</span>`).join("");
      const firstHours = hoursLines(a.opening_hours)[0];

      const li = document.createElement("li");
      li.className = "result-card";
      li.innerHTML = `
        <h3>${a.name}</h3>
        ${chips ? `<div class="chips">${chips}</div>` : ""}
        ${address(a) ? `<p class="meta">📍 ${address(a)}</p>` : ""}
        ${firstHours ? `<p class="meta">🕒 ${firstHours}</p>` : ""}`;
      li.onclick = async () => {
        await view.goTo({ target: feature, zoom: 16 });
        view.openPopup({ features: [feature], location: feature.geometry });
      };
      list.appendChild(li);
    });
}