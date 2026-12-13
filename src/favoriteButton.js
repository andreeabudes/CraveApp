// butonul "Favorit" din popup (inima goala / plina)
import { addFavorite, removeFavorite, isFavorite } from "./api.js";

const HEART_PATH =
  "M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4.5 6 4.5c2.1 0 3.4 1.1 4 2.2.6-1.1 1.9-2.2 4-2.2 3.7 0 5.6 3.9 4 7.2C19.5 16.4 12 21 12 21z";

export const HEART_EMPTY = `<svg class="heart" viewBox="0 0 24 24"><path d="${HEART_PATH}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
export const HEART_FULL = `<svg class="heart" viewBox="0 0 24 24"><path d="${HEART_PATH}" fill="#e0218a"/></svg>`;

function setFavoriteLook(button, favorite) {
  button.classList.toggle("is-favorite", favorite);
  button.innerHTML = `${favorite ? HEART_FULL : HEART_EMPTY} <span>${favorite ? "Salvat" : "Favorit"}</span>`;
}

export async function toggleFavorite(button, graphic) {
  const id = graphic.attributes.id ?? graphic.getObjectId();
  button.disabled = true;
  try {
    const favorite = await isFavorite(id);
    if (favorite) await removeFavorite(id);
    else await addFavorite({ id, name: graphic.attributes.name });
    setFavoriteLook(button, !favorite);
  } catch (err) {
    alert(err.message);
  } finally {
    button.disabled = false;
  }
}
