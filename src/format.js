// Funcții de afișare pentru datele restaurantelor: bucătării, program, adresă, preț.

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
    .filter((c, i, all) => all.indexOf(c) === i);
}

const DAYS = { Mo: "Lu", Tu: "Ma", We: "Mi", Th: "Jo", Fr: "Vi", Sa: "Sâ", Su: "Du", PH: "Sărbători" };

const JSON_DAYS = [
  ["mon", "Lu"],
  ["tue", "Ma"],
  ["wed", "Mi"],
  ["thu", "Jo"],
  ["fri", "Vi"],
  ["sat", "Sâ"],
  ["sun", "Du"]
];

export function parseHoursObject(value) {
  if (!value) return null;
  if (typeof value === "object") return value;
  if (typeof value === "string" && value.trim().startsWith("{")) {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
}

function formatJsonHours(obj) {
  const entries = JSON_DAYS
    .map(([key, label], idx) =>
      Array.isArray(obj[key]) && obj[key].length === 2
        ? { idx, label, hours: `${obj[key][0]}–${obj[key][1]}` }
        : null
    )
    .filter(Boolean);

  if (!entries.length) return [];
  if (entries.length === 7 && entries.every((e) => e.hours === "00:00–24:00")) {
    return ["Non-stop"];
  }

  const groups = [];
  for (const entry of entries) {
    const prev = groups[groups.length - 1];
    if (prev && prev.hours === entry.hours && entry.idx === prev.lastIdx + 1) {
      prev.end = entry.label;
      prev.lastIdx = entry.idx;
    } else {
      groups.push({ start: entry.label, end: entry.label, lastIdx: entry.idx, hours: entry.hours });
    }
  }

  if (groups.length === 1 && entries.length === 7) {
    return [`Zilnic: ${groups[0].hours}`];
  }

  return groups.map((g) =>
    g.start === g.end ? `${g.start}: ${g.hours}` : `${g.start}–${g.end}: ${g.hours}`
  );
}

export function hoursLines(value) {
  if (!value) return [];
  const jsonObj = parseHoursObject(value);
  if (jsonObj) return formatJsonHours(jsonObj);

  if (value.trim() === "24/7") return ["Non-stop"];
  return value
    .split(/;\s*|(?<=\d),\s*/)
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
  if (a.address) return a.address;
  return [a["addr:street"], a["addr:housenumber"]].filter(Boolean).join(" ");
}

export function price(level) {
  return level ? "$".repeat(level) : "";
}