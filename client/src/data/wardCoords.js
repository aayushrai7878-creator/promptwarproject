// Approximate ward-level centroids only (exact street addresses are never stored or displayed).
export const WARD_COORDS = {
  "Ward 1 - Arera": [23.2156, 77.4344],
  "Ward 4 - Kolar": [23.1751, 77.4192],
  "Ward 7 - TT Nagar": [23.2367, 77.3997],
  "Ward 14 - Govindpura": [23.2599, 77.4569],
  "Ward 12 - Vijay Nagar": [22.7533, 75.8937],
  "Ward 19 - Rajwada": [22.7186, 75.8557],
  "Ward 22 - Palasia": [22.7244, 75.8839],
  "Ward 25 - Rau": [22.6406, 75.8056],
  "Ward 3 - Civil Lines": [23.1645, 79.9462],
  "Ward 8 - Wright Town": [23.1669, 79.9235],
  "Ward 15 - Garha": [23.1518, 79.8981],
  "Ward 20 - Adhartal": [23.2044, 79.9533],
};

const DISTRICT_FALLBACKS = {
  Bhopal: [23.2599, 77.4126],
  Indore: [22.7196, 75.8577],
  Jabalpur: [23.1815, 79.9864],
};

export function getWardCenter(ward, district) {
  if (WARD_COORDS[ward]) return WARD_COORDS[ward];
  if (DISTRICT_FALLBACKS[district]) return DISTRICT_FALLBACKS[district];
  return [23.18, 77.95];
}
