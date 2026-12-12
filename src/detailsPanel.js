// Panoul din dreapta cu detaliile unui restaurant
import { getReviews } from "./api.js";
import { cuisineList, hoursLines, address as formatAddress, price } from "./format.js";

const panel = () => document.getElementById("details");

export function closeDetails() {
  panel().classList.remove("open");
}

export async function showDetails(attributes, { focusReview = false } = {}) {
  const a = attributes;
  const address = formatAddress(a);
  const el = panel();
  el.classList.add("open");
  el.innerHTML = `
    <button class="close" id="closeDetails">✕</button>
    <h2>${a.name ?? "Restaurant"}</h2>
    <p class="muted">${cuisineList(a.cuisine).join(", ")}</p>
    <dl>
      <dt>Adresă</dt><dd>${address || "–"}</dd>
      <dt>Program</dt><dd>${hoursLines(a.opening_hours).join("<br>") || "–"}</dd>
      <dt>Rating</dt><dd>${a.avg_rating ?? "încă nu are"}</dd>
      <dt>Preț</dt><dd>${price(a.price_level) || "–"}</dd>
    <h3>Recenzii</h3>
    <ul id="reviews"><li>Se încarcă…</li></ul>
    <div id="reviewForm" class="placeholder">Formularul „Adaugă recenzie” vine aici (Teodora, M3).</div>`;

  document.getElementById("closeDetails").onclick = closeDetails;

  const reviews = await getReviews(a.id ?? a.__OBJECTID);
  document.getElementById("reviews").innerHTML = reviews
    .map((r) => `<li><b>${r.user}</b> ${"★".repeat(r.rating)}<br>${r.comment}</li>`)
    .join("");

  if (focusReview) document.getElementById("reviewForm").scrollIntoView({ behavior: "smooth" });
}