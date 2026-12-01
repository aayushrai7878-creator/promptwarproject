const CATEGORY_MAP = {
  water: "water",
  "drinking water": "water",
  "water supply": "water",
  phed: "water",
  jal: "water",
  pani: "water",
  pipeline: "water",

  electricity: "electricity",
  power: "electricity",
  "power cut": "electricity",
  "street light": "electricity",
  transformer: "electricity",
  discom: "electricity",
  bijli: "electricity",

  roads: "roads",
  road: "roads",
  potholes: "roads",
  "road repair": "roads",
  pwd: "roads",
  sadak: "roads",
  drainage: "roads",

  ration: "ration",
  pds: "ration",
  "fair price shop": "ration",
  "food & civil supplies": "ration",
  anaj: "ration",

  pension: "pension",
  "old age pension": "pension",
  "widow pension": "pension",
  "social welfare": "pension",
};

function normalizeCategory(rawCategory, department = "") {
  const candidates = [rawCategory, department]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());

  for (const cand of candidates) {
    if (CATEGORY_MAP[cand]) return CATEGORY_MAP[cand];
    for (const [key, canonical] of Object.entries(CATEGORY_MAP)) {
      if (cand.includes(key)) return canonical;
    }
  }
  return "other";
}

module.exports = { normalizeCategory, CATEGORY_MAP };
