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

const ALLERGEN_GROUPS: Record<string, Allergen[]> = {
  nut: ['peanut', 'tree_nut'],
  seafood: ['shellfish'],
  mungfali: ['peanut'],
  kaju: ['tree_nut'],
  badam: ['tree_nut'],
  doodh: ['dairy'],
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
  cashews: 'tree_nut',
  almond: 'tree_nut',
  almonds: 'tree_nut',
  walnut: 'tree_nut',
  walnuts: 'tree_nut',
  pistachio: 'tree_nut',
  pistachios: 'tree_nut',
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

export function resolveAllergenToken(raw: string): Allergen[] | null {
  const cleaned = raw
    .toLowerCase()
    .replace(/\b(?:products?|free|allerg(?:y|ies|ic)|intolerant|butter)\b/g, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/s$/, '');
  if (!cleaned || cleaned === 'none' || cleaned === 'nil' || cleaned === 'na' || cleaned === 'n a') return null;
  return ALLERGEN_GROUPS[cleaned] ?? (ALLERGEN_ALIASES[cleaned] ? [ALLERGEN_ALIASES[cleaned]] : null);
}

export function normalizeAllergens(input: readonly string[] | undefined | null): string[] {
  if (!input?.length) return [];
  const out = new Set<string>();
  for (const raw of input) {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || trimmed === 'none' || trimmed === 'nil' || trimmed === 'no allergies' || trimmed === 'n/a') {
      continue;
    }
    const hit = resolveAllergenToken(raw);
    if (!hit) throw new Error(`Unknown allergen "${raw}"`);
    for (const a of hit) out.add(a);
  }
  return [...out].sort();
}

/** Extracts ONLY permanent, non-negated allergies ("allergic to X", "intolerant to X", "X intolerant"). */
export function extractStatedAllergens(text: string): Allergen[] {
  const lower = text.toLowerCase();
  const out = new Set<Allergen>();

  // Skip clauses that negate the allergy (e.g. "I'm not allergic to peanuts", "no allergy to dairy")
  const permanentRegex =
    /(?:(?<!\bnot\s)(?<!\bno\s)(?<!\bnever\s)\b(?:allergic to|intolerant to)\s+([a-z][a-z\s,_-]{1,50}?)(?=\s*(?:\.|!|\?|,?\s*but|\band i\b|$)))|\b([a-z]+)\s+intolerant\b/gi;

  for (const m of lower.matchAll(permanentRegex)) {
    const matchStart = m.index ?? 0;
    const prefix = lower.slice(Math.max(0, matchStart - 18), matchStart);
    if (/\b(?:not|never|no|aren't|isn't|wasn't|don't|dont)\s*$/i.test(prefix)) continue;

    const chunk = (m[1] ?? m[2] ?? '').trim();
    for (const part of chunk.split(/\s*(?:,|\band\b|\bor\b)\s*/)) {
      const hit = part.trim() ? resolveAllergenToken(part.trim()) : null;
      if (hit) hit.forEach((a) => out.add(a));
    }
  }
  return [...out].sort();
}

/** Extracts temporary per-request avoidances (including "no peanuts", "without dairy", "bina kaju"). */
export function extractRequestAvoidAllergens(text: string): Allergen[] {
  const lower = text.toLowerCase();
  const out = new Set<Allergen>(extractStatedAllergens(text));
  const phraseRegex =
    /(?:no|without|avoid|bina|mat)\s+([a-z][a-z\s,_-]{1,60}?)(?=\s*(?:\.|!|\?|$))/gi;
  for (const m of lower.matchAll(phraseRegex)) {
    const chunk = (m[1] ?? '').trim();
    for (const part of chunk.split(/\s*(?:,|\band\b|\bor\b)\s*/)) {
      const hit = part.trim() ? resolveAllergenToken(part.trim()) : null;
      if (hit) hit.forEach((a) => out.add(a));
    }
  }
  for (const term of [...Object.keys(ALLERGEN_GROUPS), ...Object.keys(ALLERGEN_ALIASES)]) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:no|without|bina|mat)\\s+${escaped}|${escaped}\\s+mat`, 'i').test(lower)) {
      resolveAllergenToken(term)?.forEach((a) => out.add(a));
    }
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
    lower.match(/(?:under|below)\s*₹?\s*(\d{2,5})\b(?!\s*min)/i) ??
    lower.match(/₹?\s*(\d{2,5})\s*(?:ke andar|tak|se kam|under|below)\b(?!\s*min)/i);
  if (budgetMatch) hints.maxPrice = Number(budgetMatch[1]);

  if (/\b(?:not spicy|no spice|no spicy|less spicy|kam teekha|mild|halka|spice kam)\b/i.test(lower)) {
    hints.maxSpice = 2;
  } else if (/\b(?:teekha|teekhi|spicy|chatpata)\b/i.test(lower)) {
    hints.minSpice = 3;
  }

  hints.avoidAllergens = extractRequestAvoidAllergens(text);

  if (/\bjain\b/i.test(lower)) hints.dietHint = 'jain';
  else if (/\b(veg|vegetarian|shakahari)\b/i.test(lower) && !/non[-\s]?veg/i.test(lower)) {
    hints.dietHint = 'veg';
  }

  return hints;
}
