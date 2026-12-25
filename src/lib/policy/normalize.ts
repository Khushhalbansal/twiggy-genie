export type Diet = 'veg' | 'jain' | 'eggetarian' | 'nonveg';

export const ALLOWED_ALLERGENS = [
  'dairy',
  'egg',
  'gluten',
  'peanut',
  'shellfish',
  'soy',
  'tree_nut',
] as const;
export type Allergen = (typeof ALLOWED_ALLERGENS)[number];

export const CITY_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
};

const DIET_ALIASES: Record<string, Diet> = {
  veg: 'veg',
  vegetarian: 'veg',
  pure_veg: 'veg',
  jain: 'jain',
  eggetarian: 'eggetarian',
  egg: 'eggetarian',
  nonveg: 'nonveg',
  'non-veg': 'nonveg',
  non_veg: 'nonveg',
};

const ALLERGEN_ALIASES: Record<string, Allergen> = {
  dairy: 'dairy',
  milk: 'dairy',
  lactose: 'dairy',
  cheese: 'dairy',
  paneer: 'dairy',
  egg: 'egg',
  eggs: 'egg',
  gluten: 'gluten',
  wheat: 'gluten',
  peanut: 'peanut',
  peanuts: 'peanut',
  groundnut: 'peanut',
  groundnuts: 'peanut',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  lobster: 'shellfish',
  soy: 'soy',
  soya: 'soy',
  soybean: 'soy',
  soybeans: 'soy',
  tree_nut: 'tree_nut',
  treenut: 'tree_nut',
  'tree nut': 'tree_nut',
  'tree nuts': 'tree_nut',
  tree_nuts: 'tree_nut',
  cashew: 'tree_nut',
  almond: 'tree_nut',
  walnut: 'tree_nut',
  pistachio: 'tree_nut',
};

const CITY_ALIASES: Record<string, string> = {
  bengaluru: 'Bengaluru',
  bangalore: 'Bengaluru',
  blr: 'Bengaluru',
  mumbai: 'Mumbai',
  bombay: 'Mumbai',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  ncr: 'Delhi',
  hyderabad: 'Hyderabad',
  hyd: 'Hyderabad',
  pune: 'Pune',
  poona: 'Pune',
  chennai: 'Chennai',
  madras: 'Chennai',
};

export function normalizeDiet(input: string | undefined | null): Diet {
  if (!input) return 'veg';
  const key = input.trim().toLowerCase();
  const mapped = DIET_ALIASES[key];
  if (!mapped) {
    throw new Error(`Unsupported diet "${input}". Expected veg, jain, eggetarian, or nonveg.`);
  }
  return mapped;
}

export function normalizeAllergens(input: readonly string[] | undefined | null): string[] {
  if (!input?.length) return [];
  const out = new Set<string>();
  for (const raw of input) {
    const key = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!key) continue;
    out.add(ALLERGEN_ALIASES[key] ?? key.replace(/\s+/g, '_'));
  }
  return [...out].sort();
}

export function normalizeCity(input: string | undefined | null): string {
  if (!input?.trim()) return 'Bengaluru';
  const key = input.trim().toLowerCase();
  return CITY_ALIASES[key] ?? input.trim();
}

export function getCityCentroid(city: string): { lat: number; lng: number } {
  const canonical = normalizeCity(city);
  return CITY_CENTROIDS[canonical] ?? CITY_CENTROIDS.Bengaluru;
}

export interface HinglishHints {
  isHinglish: boolean;
  maxPrice?: number;
  minSpice?: number;
  maxSpice?: number;
  avoidAllergens: string[];
  dietHint?: Diet;
}

const HINGLISH_MARKERS =
  /\b(bhai|yaar|kuch|teekha|teekhi|kam|andar|bina|daalna|mat|chahiye|bhej|khana|khane|sasta|jaldi|aur|ek|do|teen|meetha|thanda|garam|bhukh)\b/i;

/** Extracts deterministic constraint hints from Hinglish phrases as a safety net alongside the LLM. */
export function extractHinglishHints(text: string): HinglishHints {
  const lower = text.toLowerCase();
  const isHinglish = HINGLISH_MARKERS.test(lower);
  const hints: HinglishHints = { isHinglish, avoidAllergens: [] };

  const budgetMatch =
    lower.match(/(?:under|below)\s*₹?\s*(\d{2,5})/i) ??
    lower.match(/₹?\s*(\d{2,5})\s*(?:ke andar|tak|se kam|under|below)/i);
  if (budgetMatch) hints.maxPrice = Number(budgetMatch[1]);

  if (/kam teekha|mild|halka|spice kam/i.test(lower)) hints.maxSpice = 2;
  else if (/teekha|teekhi|spicy|chatpata/i.test(lower)) hints.minSpice = 3;

  for (const [alias, canonical] of Object.entries(ALLERGEN_ALIASES)) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:no|without|bina|mat|allergic to)\\s+${escaped}|${escaped}\\s+mat`, 'i').test(lower)) {
      if (!hints.avoidAllergens.includes(canonical)) hints.avoidAllergens.push(canonical);
    }
  }

  if (/\bjain\b/i.test(lower)) hints.dietHint = 'jain';
  else if (/\b(veg|vegetarian|shakahari)\b/i.test(lower) && !/non[-\s]?veg/i.test(lower)) {
    hints.dietHint = 'veg';
  }

  return hints;
}
