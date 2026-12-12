// Funcții de afișare pentru datele din OpenStreetMap: bucătării, program, adresă, preț.

const CUISINES = {
  regional: "tradițională românească", local: "tradițională românească", romanian: "românească", pizza: "pizza", italian: "italiană",
  italian_pizza: "pizza italiană", burger: "burgeri", international: "internațională", sushi: "sushi",
  grill: "grill", coffee_shop: "cafenea", chinese: "chinezească", turkish: "turcească", lebanese: "libaneză",
  pasta: "paste", bistro: "bistro", greek: "grecească", barbecue: "barbecue", asian: "asiatică",
  japanese: "japoneză", vietnamese: "vietnameză", bar: "bar", soup: "ciorbe", fish: "pește",
  breakfast: "mic dejun", mediterranean: "mediteraneană", steak_house: "steak house", buffet: "bufet",
  chicken: "pui", american: "americană", mexican: "mexicană", indian: "indiană", sandwich: "sandvișuri",
  seafood: "fructe de mare", french: "franțuzească", kebab: "kebab", korean: "coreeană", pub: "pub",
  ice_cream: "înghețată", dessert: "desert", european: "europeană", cake: "prăjituri", pancake: "clătite",
  savory_pancakes: "clătite sărate", beef_bowl: "beef bowl", sausage: "cârnați", vegan: "vegană",
  vegetarian: "vegetariană", thai: "thailandeză", spanish: "spaniolă", georgian: "georgiană"
};

/** "greek;fish" -> ["grecească", "pește"] */
export function cuisineList(value) {
  if (!value) return [];
  return value
    .split(";")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => CUISINES[c] ?? c.replace(/_/g, " "))
    .filter((c, i, all) => all.indexOf(c) === i); // fara dubluri 
}

const DAYS = { Mo: "Lu", Tu: "Ma", We: "Mi", Th: "Jo", Fr: "Vi", Sa: "Sâ", Su: "Du", PH: "Sărbători" };

/** "Su-Th 12:00-01:00; Fr-Sa 12:00-03:00" → ["Du–Jo: 12:00–01:00", "Vi–Sâ: 12:00–03:00"] */
export function hoursLines(value) {
  if (!value) return [];
  if (value.trim() === "24/7") return ["Non-stop"];
  return value
    .split(/;\s*|(?<=\d),\s*/) // grupele sunt despărțite prin „;” sau prin „,” după o oră
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^([A-Za-z,\- ]+?)\s+(\d.*)$/);
      const translate = (s) => s.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (d) => DAYS[d]).replace(/-/g, "–");
      if (!match) return translate(part.replace(/"/g, ""));
      const days = match[1].trim() === "Mo-Su" ? "Zilnic" : translate(match[1].trim()).replace(/,/g, ", ");
      return `${days}: ${match[2].replace(/-/g, "–").replace(/,/g, ", ")}`;
    });
}

export function address(a) {
  return [a["addr:street"], a["addr:housenumber"]].filter(Boolean).join(" ");
}

export function price(level) {
  return level ? "$".repeat(level) : "";
}