// click pe un restaurant - harta se duce la el si se deschide popup-ul
import { cuisineList, hoursLines, address } from "./format.js";
import { formatDistance } from "./radiusSearch.js";

export async function refreshResults(view, layer, distanceById = null) {
  const where = layer.definitionExpression || "1=1";
  const hasDistances = distanceById && distanceById.size > 0;

  const { features } = await layer.queryFeatures({
    where,
    outFields: ["*"],
    returnGeometry: true,
    ...(hasDistances ? {} : { orderByFields: ["name"], num: 50 })
  });
  const count = await layer.queryFeatureCount({ where });

  let visible = features.filter((f) => f.attributes.name);
  if (hasDistances) {
    visible.sort(
      (a, b) =>
        (distanceById.get(a.attributes.id) ?? Infinity) -
        (distanceById.get(b.attributes.id) ?? Infinity)
    );
    visible = visible.slice(0, 50);
  }

  document.getElementById("resultsCount").textContent = `(${count})`;
  const list = document.getElementById("resultsList");
  list.innerHTML = "";
  visible.forEach((feature) => {
    const a = feature.attributes;
    const chips = cuisineList(a.cuisine).slice(0, 3).map((c) => `<span class="chip">${c}</span>`).join("");
    const firstHours = hoursLines(a.opening_hours)[0];
    const dist = hasDistances ? formatDistance(distanceById.get(a.id)) : "";

    const li = document.createElement("li");
    li.className = "result-card";
    li.innerHTML = `
      <h3>${a.name}</h3>
      ${dist ? `<p class="meta"><b>📏 ${dist}</b></p>` : ""}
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