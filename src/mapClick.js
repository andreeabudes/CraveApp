// Click pe harta - un singur popup.

export function setupMapClick(view, restaurantsLayer, neighborhoodsLayer) {
  view.popupEnabled = false;

  view.on("click", async (event) => {
    if (view.cravePickMode) return;

    const restaurantHit = await view.hitTest(event, { include: [restaurantsLayer] });
    const restaurant = restaurantHit.results[0]?.graphic;
    if (restaurant) {
      view.openPopup({ features: [restaurant], location: restaurant.geometry });
      return;
    }

    const neighborhoodHit = await view.hitTest(event, { include: [neighborhoodsLayer] });
    const neighborhood = neighborhoodHit.results[0]?.graphic;
    if (neighborhood) {
      view.openPopup({ features: [neighborhood], location: event.mapPoint });
    } else {
      view.closePopup();
    }
  });
}