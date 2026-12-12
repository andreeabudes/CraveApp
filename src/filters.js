// filtrele din panoul din stanga: rating minim, pret, program, raza.

const PRICES = [
  { value: 1, label: "Ieftin" },
  { value: 2, label: "Mediu" },
  { value: 3, label: "Scump" }
];

export function setupFilters(onChange) {
  const el = document.getElementById("filters");
  el.innerHTML = `
    <form class="filters" id="filtersForm">
      <h2 class="filters__title">Filtre</h2>

      <div class="filters__group">
        <span class="filters__label">Rating minim</span>
        <div class="stars" id="stars">
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star" data-value="${n}" aria-label="${n} stele">★</button>`).join("")}
        </div>
      </div>

      <div class="filters__group">
        <span class="filters__label">Preț</span>
        <div class="price-options">
          ${PRICES.map((p) => `
            <label class="price-option">
              <input type="checkbox" name="price" value="${p.value}" />
              <span>${p.label}</span>
            </label>`).join("")}
        </div>
      </div>

      <label class="switch">
        <input type="checkbox" id="openNow" />
        <span class="switch__track"></span>
        Deschis acum
      </label>

      <div class="filters__group">
        <span class="filters__label">Rază: <b id="radiusValue">2 km</b></span>
        <input type="range" id="radiusKm" min="0.5" max="10" step="0.5" value="2" />
      </div>

      <div class="filters__buttons">
        <button type="submit" class="btn">Filtrează</button>
        <button type="button" class="btn btn--ghost" id="resetFilters">Resetează</button>
      </div>
    </form>`;

  // stelutele
  let minRating = 0;
  const stars = el.querySelectorAll(".star");
  const paintStars = () => stars.forEach((s) => s.classList.toggle("on", Number(s.dataset.value) <= minRating));
  stars.forEach((star) => {
    star.onclick = () => {
      const value = Number(star.dataset.value);
      minRating = minRating === value ? 0 : value;
      paintStars();
    };
  });

  const radius = el.querySelector("#radiusKm");
  radius.oninput = () => (el.querySelector("#radiusValue").textContent = `${radius.value} km`);

  const form = el.querySelector("#filtersForm");
  const currentFilters = () => {
    const checked = [...form.querySelectorAll("[name=price]:checked")].map((c) => Number(c.value));
    return {
      minRating,
      prices: checked.length ? checked : [1, 2, 3], // nimic bifat = orice pret
      openNow: form.querySelector("#openNow").checked,
      radiusKm: Number(radius.value)
    };
  };

  form.onsubmit = (event) => {
    event.preventDefault();
    onChange(currentFilters());
  };

  el.querySelector("#resetFilters").onclick = () => {
    form.reset();
    minRating = 0;
    paintStars();
    el.querySelector("#radiusValue").textContent = "2 km";
    onChange(currentFilters());
  };
}

// aici mai trb adaugate date de la ioana!!
export function applyFilters(layer, { minRating, prices }) {
  const has = (name) => layer.fields.some((f) => f.name === name);
  const conditions = [];
  if (minRating > 0 && has("avg_rating")) conditions.push(`avg_rating >= ${minRating}`);
  if (prices.length < 3 && has("price_level")) conditions.push(`price_level IN (${prices.join(",") || 0})`);
  layer.definitionExpression = conditions.join(" AND ") || null;
}