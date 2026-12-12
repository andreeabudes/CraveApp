import Locate from "@arcgis/core/widgets/Locate";
import Search from "@arcgis/core/widgets/Search";
import Legend from "@arcgis/core/widgets/Legend";
import Expand from "@arcgis/core/widgets/Expand";

export function setupWidgets(view, restaurantsLayer) {
  const locate = new Locate({ view });
  view.ui.add(locate, "top-left");

  const search = new Search({
    view,
    container: "searchBox",
    allPlaceholder: "Caută un restaurant sau o adresă",
    includeDefaultSources: true,
    sources: [
      {
        layer: restaurantsLayer,
        name: "Restaurante",
        placeholder: "Caută un restaurant",
        searchFields: ["name"],
        displayField: "name",
        exactMatch: false,
        outFields: ["*"]
      }
    ]
  });

  const legend = new Expand({
    view,
    content: new Legend({ view }),
    expandTooltip: "Legendă",
    expanded: false, 
    mode: "floating"
  });
  view.ui.add(legend, "bottom-right");

  return { locate, search };
}