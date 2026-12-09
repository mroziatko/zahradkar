import type { Relation } from "./parse.ts";

// Starter data: well-known companion-planting pairings (gardening folklore and extension-service advice, as
// summarised on Wikipedia's "List of companion plants"). Only facts (pairs and months) are taken, no text is
// copied, so no licence terms carry over (ADR-0018). Months are for central Europe.
export const SEED_PLANTS: [latin: string, sk: string, en: string, sow: number[], plant: number[]][] = [
  ["Solanum lycopersicum", "Paradajka", "Tomato", [3, 4], [5]],
  ["Daucus carota", "Mrkva", "Carrot", [3, 4, 5, 6], []],
  ["Allium cepa", "Cibuľa", "Onion", [3, 4], [3, 4]],
  ["Allium sativum", "Cesnak", "Garlic", [10], [3, 10]],
  ["Lactuca sativa", "Šalát hlávkový", "Lettuce", [3, 4, 5, 6, 7], [4, 5]],
  ["Phaseolus vulgaris", "Fazuľa", "Bean", [5, 6], []],
  ["Pisum sativum", "Hrach", "Pea", [3, 4], []],
  ["Brassica oleracea", "Kapusta", "Cabbage", [3, 4], [5, 6]],
  ["Capsicum annuum", "Paprika", "Pepper", [2, 3], [5]],
  ["Cucumis sativus", "Uhorka", "Cucumber", [4, 5], [5, 6]],
  ["Solanum tuberosum", "Zemiak", "Potato", [], [4, 5]],
  ["Tagetes patula", "Aksamietnica", "Marigold", [4], [5]],
  ["Ocimum basilicum", "Bazalka", "Basil", [3, 4], [5]],
  ["Raphanus sativus", "Reďkovka", "Radish", [3, 4, 5, 8], []],
  ["Petroselinum crispum", "Petržlen", "Parsley", [3, 4], []],
];

export const SEED_COMPANIONS: [string, string, Relation][] = [
  ["Solanum lycopersicum", "Ocimum basilicum", "good"],
  ["Solanum lycopersicum", "Daucus carota", "good"],
  ["Solanum lycopersicum", "Tagetes patula", "good"],
  ["Solanum lycopersicum", "Brassica oleracea", "bad"],
  ["Solanum lycopersicum", "Solanum tuberosum", "bad"],
  ["Daucus carota", "Allium cepa", "good"],
  ["Daucus carota", "Pisum sativum", "good"],
  ["Allium cepa", "Phaseolus vulgaris", "bad"],
  ["Allium cepa", "Pisum sativum", "bad"],
  ["Allium sativum", "Phaseolus vulgaris", "bad"],
  ["Allium sativum", "Lactuca sativa", "good"],
  ["Lactuca sativa", "Raphanus sativus", "good"],
  ["Lactuca sativa", "Daucus carota", "good"],
  ["Phaseolus vulgaris", "Cucumis sativus", "good"],
  ["Phaseolus vulgaris", "Capsicum annuum", "neutral"],
  ["Pisum sativum", "Cucumis sativus", "good"],
  ["Capsicum annuum", "Ocimum basilicum", "good"],
  ["Cucumis sativus", "Solanum tuberosum", "bad"],
  ["Brassica oleracea", "Petroselinum crispum", "neutral"],
];
