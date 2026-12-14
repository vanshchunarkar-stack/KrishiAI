import { CROP_ALIASES, type CropAliasEntry } from '../data/cropAliases';
import type { NitrogenLevel, SoilOverride, SoilProfile, WeatherTelemetry } from '../types/krishi';

export interface ResolvedCropQuery {
  originalQuery: string;
  canonicalName: string;
  wikiTitle: string;
  category: string;
  matchedAlias?: string;
}

function normalizeCropQueryString(input: string): string {
  // Preserve Unicode letters (including Hindi/Marathi Devanagari) and ASCII digits/hyphens
  return input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveCropAlias(rawQuery: string): ResolvedCropQuery {
  const cleaned = rawQuery.trim();
  const normalized = normalizeCropQueryString(cleaned);

  if (!normalized) {
    return {
      originalQuery: 'Cotton',
      canonicalName: 'Cotton',
      wikiTitle: 'Cotton',
      category: 'Cash & Fiber Crop',
    };
  }

  for (const entry of CROP_ALIASES) {
    const canonicalNorm = normalizeCropQueryString(entry.canonical);
    if (
      canonicalNorm === normalized ||
      entry.aliases.some((alias) => normalizeCropQueryString(alias) === normalized)
    ) {
      const matchedAlias = canonicalNorm === normalized ? undefined : cleaned;
      return {
        originalQuery: cleaned,
        canonicalName: entry.canonical,
        wikiTitle: entry.wikiTitle,
        category: entry.category,
        matchedAlias,
      };
    }
  }

  const titleCase = cleaned
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');

  return {
    originalQuery: cleaned,
    canonicalName: titleCase,
    wikiTitle: titleCase,
    category: 'Agricultural Crop',
  };
}

export function matchLocalCropAliases(query: string): CropAliasEntry[] {
  const normalized = normalizeCropQueryString(query);
  if (!normalized) return [];

  const exactOrPrefix: CropAliasEntry[] = [];
  const contains: CropAliasEntry[] = [];

  for (const entry of CROP_ALIASES) {
    const canonicalNorm = normalizeCropQueryString(entry.canonical);
    const aliasNorms = entry.aliases.map((a) => normalizeCropQueryString(a));

    if (
      canonicalNorm.startsWith(normalized) ||
      aliasNorms.some((a) => a.startsWith(normalized))
    ) {
      exactOrPrefix.push(entry);
    } else if (
      canonicalNorm.includes(normalized) ||
      aliasNorms.some((a) => a.includes(normalized))
    ) {
      contains.push(entry);
    }
  }

  return [...exactOrPrefix, ...contains].slice(0, 5);
}

const BOTANICAL_POSITIVE_PATTERN =
  /\b(plant|crop|fruit|vegetable|grain|cereal|legume|pulse|spice|herb|tree|shrub|vine|cultivar|botanical|species|genus|family|seed|tuber|rhizome|bulb|flower|flowering|edible|agriculture|agricultural|cultivated|orchard|melon|gourd|berry|nut|oilseed|millet|grass|poaceae|fabaceae|solanaceae|brassicaceae|cucurbitaceae|rutaceae|malvaceae|apiaceae|zingiberaceae|rosaceae|allium|citrus|palm|foliage|harvest|forage|fodder)\b/i;

const NON_BOTANICAL_BLOCK_PATTERN =
  /\b(disambiguation|corporation|company|inc\.|multinational|technology|software|smartphone|operating system|telecom|telecommunications|television|tv series|film|movie|album|song|singer|actor|actress|politician|football|cricket|basketball|municipality|county|province|district|city in|town in|village in|river in|airline|airport|video game|comic|novel|character|unit of mass|calendar|flightless bird|bird native|coin|currency|bank)\b/i;

export function isBotanicalCropArticle(title: string, text: string): boolean {
  const titleLower = title.toLowerCase().trim();
  const combined = `${title} ${text}`;

  if (
    titleLower.startsWith('list of ') ||
    titleLower.startsWith('lists of ') ||
    titleLower.startsWith('history of ') ||
    titleLower.startsWith('timeline of ') ||
    titleLower.startsWith('outline of ') ||
    titleLower.startsWith('glossary of ') ||
    titleLower.startsWith('index of ') ||
    titleLower.startsWith('category:') ||
    titleLower.includes(' cuisine') ||
    titleLower.includes('(disambiguation)') ||
    titleLower.includes(' inc.') ||
    titleLower.includes(' s.a.') ||
    titleLower.includes(' county') ||
    titleLower.includes(' (film)') ||
    titleLower.includes(' (song)') ||
    titleLower.includes(' (album)') ||
    titleLower.includes(' (bird)') ||
    titleLower.includes(' (company)') ||
    titleLower.includes(' (software)') ||
    titleLower.includes(' (unit)')
  ) {
    return false;
  }

  if (text.toLowerCase().includes('may refer to:')) {
    return false;
  }

  const hasBotanicalSignal = BOTANICAL_POSITIVE_PATTERN.test(combined);
  const hasNonBotanicalSignal = NON_BOTANICAL_BLOCK_PATTERN.test(combined);

  if (hasNonBotanicalSignal && !hasBotanicalSignal) {
    return false;
  }

  // If the text is long enough (a summary extract), require at least one botanical signal
  if (text.trim().length >= 50) {
    return hasBotanicalSignal;
  }

  // For short autocomplete descriptions, allow unless explicitly non-botanical
  return !hasNonBotanicalSignal;
}

export function scoreCropCandidate(query: string, title: string, description: string): number {
  const q = normalizeCropQueryString(query);
  const t = normalizeCropQueryString(title);
  const queryTokens = q.split(' ').filter((tok) => tok.length >= 2);
  let score = 0;

  if (t === q) score += 50;
  else if (t.startsWith(q)) score += 35;
  else if (t.includes(q)) score += 20;
  else if (queryTokens.length > 0 && queryTokens.some((tok) => t.includes(tok))) score += 10;
  else score -= 45;

  if (BOTANICAL_POSITIVE_PATTERN.test(`${title} ${description}`)) {
    score += 35;
  }
  if (/\((fruit|plant|crop|vegetable|spice|herb|grain)\)/i.test(title)) {
    score += 25;
  }
  if (NON_BOTANICAL_BLOCK_PATTERN.test(`${title} ${description}`)) {
    score -= 80;
  }

  return score;
}

/**
 * USDA Soil Texture Triangle classification from clay%, sand%, and silt% (0–100).
 */
export function classifyUsdaSoilTexture(clayPct: number, sandPct: number, siltPct: number): string {
  const total = clayPct + sandPct + siltPct;
  if (!Number.isFinite(total) || total <= 0) return 'Loam';

  const clay = (clayPct / total) * 100;
  const sand = (sandPct / total) * 100;
  const silt = (siltPct / total) * 100;

  if (clay >= 40) {
    if (sand >= 45) return 'Sandy Clay';
    if (silt >= 40) return 'Silty Clay';
    return 'Clay';
  }
  if (clay >= 27) {
    if (sand > 45) return 'Sandy Clay Loam';
    if (sand <= 20) return 'Silty Clay Loam';
    return 'Clay Loam';
  }
  if (clay >= 20 && silt < 28 && sand > 45) {
    return 'Sandy Clay Loam';
  }
  if (silt >= 80 && clay < 12) return 'Silt';
  if (silt >= 50) return 'Silt Loam';
  if (clay >= 7 && clay < 27 && silt >= 28 && silt < 50 && sand <= 52) return 'Loam';
  if (sand >= 85 && silt + 1.5 * clay < 15) return 'Sand';
  if (sand >= 70 && silt + 2 * clay < 30) return 'Loamy Sand';
  return 'Sandy Loam';
}

export function classifyTotalNitrogenGPerKg(nitrogenGPerKg: number): NitrogenLevel {
  // Standard agronomic topsoil total-N tiers: < 1.0 g/kg (0.10%) Low, 1.0–1.8 g/kg Medium, > 1.8 g/kg High
  if (!Number.isFinite(nitrogenGPerKg) || nitrogenGPerKg < 1.0) return 'Low';
  if (nitrogenGPerKg <= 1.8) return 'Medium';
  return 'High';
}

export function estimateRegionalSoilProfile(
  lat: number,
  lon: number,
  state?: string,
  district?: string,
): SoilProfile {
  const stateLower = (state || '').toLowerCase();
  const districtLower = (district || '').toLowerCase();
  const isWithinIndia = lat >= 6.0 && lat <= 37.5 && lon >= 68.0 && lon <= 97.5;

  // Himalayan & Sub-Himalayan Mountain Soils (HP, Uttarakhand, J&K, Ladakh)
  if (
    stateLower.includes('himachal') ||
    stateLower.includes('uttarakhand') ||
    stateLower.includes('jammu') ||
    stateLower.includes('kashmir') ||
    stateLower.includes('sikkim')
  ) {
    return {
      texture: 'Loam',
      ph: 6.2,
      organicCarbonPct: 1.05,
      nitrogen: 'Medium',
      phosphorus: 'Medium',
      potassium: 'Medium',
      regionLabel: 'Himalayan Mountain Brown Soil Zone',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Northeast India Acidic Soils (Assam, Meghalaya, Nagaland, Manipur, Tripura, Arunachal, Mizoram)
  if (
    stateLower.includes('assam') ||
    stateLower.includes('meghalaya') ||
    stateLower.includes('manipur') ||
    stateLower.includes('nagaland') ||
    stateLower.includes('tripura') ||
    stateLower.includes('arunachal') ||
    stateLower.includes('mizoram') ||
    (isWithinIndia && lon > 89.5)
  ) {
    return {
      texture: 'Red Lateritic Loam',
      ph: 5.3,
      organicCarbonPct: 1.15,
      nitrogen: 'Medium',
      phosphorus: 'Low',
      potassium: 'Medium',
      regionLabel: 'Northeast Humid Acidic Belt',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // High-rainfall Western Ghats / Kerala / Goa / Konkan Acidic Laterite
  if (
    stateLower.includes('kerala') ||
    stateLower.includes('goa') ||
    districtLower.includes('ratnagiri') ||
    districtLower.includes('sindhudurg') ||
    districtLower.includes('mangaluru') ||
    districtLower.includes('udupi') ||
    (isWithinIndia && lat < 13.0 && lon < 76.5)
  ) {
    return {
      texture: 'Red Lateritic Loam',
      ph: 5.6,
      organicCarbonPct: 0.92,
      nitrogen: 'Medium',
      phosphorus: 'Low',
      potassium: 'Medium',
      regionLabel: 'Western Ghats Lateritic Agro-Zone',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Punjab / Haryana / Western UP Indo-Gangetic Alluvial Plains
  if (
    stateLower.includes('punjab') ||
    stateLower.includes('haryana') ||
    stateLower.includes('delhi') ||
    districtLower.includes('ludhiana') ||
    districtLower.includes('amritsar') ||
    districtLower.includes('karnal') ||
    (isWithinIndia && lat >= 28.0 && lon >= 73.5 && lon <= 79.5)
  ) {
    return {
      texture: 'Alluvial Sandy Loam',
      ph: 7.8,
      organicCarbonPct: 0.45,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'High',
      regionLabel: 'Indo-Gangetic Alluvial Belt',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Eastern UP / Bihar / West Bengal Gangetic Alluvial Silt Loam
  if (
    stateLower.includes('uttar pradesh') ||
    stateLower.includes('bihar') ||
    stateLower.includes('west bengal') ||
    (isWithinIndia && lat >= 22.0 && lat <= 28.0 && lon >= 80.5 && lon <= 89.5)
  ) {
    return {
      texture: 'Silt Loam',
      ph: 6.9,
      organicCarbonPct: 0.58,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'Medium',
      regionLabel: 'Middle & Lower Gangetic Alluvial Plains',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Arid Rajasthan Calcareous Sandy Loam
  if (
    stateLower.includes('rajasthan') ||
    (isWithinIndia && lat >= 24.5 && lat < 29.0 && lon < 74.5)
  ) {
    return {
      texture: 'Sandy Loam',
      ph: 8.4,
      organicCarbonPct: 0.28,
      nitrogen: 'Low',
      phosphorus: 'Low',
      potassium: 'High',
      regionLabel: 'Arid Western Calcareous Sandy Belt',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Gujarat Saurashtra Medium Black / Alluvial Loam
  if (stateLower.includes('gujarat') || (isWithinIndia && lat >= 20.5 && lat < 24.5 && lon < 74.2)) {
    return {
      texture: 'Medium Black Loam',
      ph: 7.9,
      organicCarbonPct: 0.48,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'High',
      regionLabel: 'Gujarat Basalt & Alluvial Zone',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Vidarbha / Nagpur & Malwa / Indore Deep Black Cotton Vertisols
  if (
    districtLower.includes('nagpur') ||
    districtLower.includes('indore') ||
    districtLower.includes('amravati') ||
    districtLower.includes('wardha') ||
    districtLower.includes('akola') ||
    stateLower.includes('madhya pradesh') ||
    (isWithinIndia && lat >= 20.4 && lat <= 24.8 && lon >= 74.5 && lon <= 81.5)
  ) {
    return {
      texture: 'Black Cotton Soil (Vertisol Clay)',
      ph: 7.5,
      organicCarbonPct: 0.56,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'High',
      regionLabel: 'Deccan / Malwa Vertisol Zone',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Western Maharashtra / Nashik / Pune Medium Black Basalt Loam
  if (
    districtLower.includes('nashik') ||
    districtLower.includes('pune') ||
    districtLower.includes('satara') ||
    districtLower.includes('sangli') ||
    stateLower.includes('maharashtra') ||
    (isWithinIndia && lat >= 16.5 && lat < 20.5 && lon >= 73.2 && lon < 76.5)
  ) {
    return {
      texture: 'Medium Black Loam',
      ph: 7.4,
      organicCarbonPct: 0.54,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'High',
      regionLabel: 'Western Deccan Basalt Zone',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Odisha / Chhattisgarh / Jharkhand Red & Yellow Loam
  if (
    stateLower.includes('odisha') ||
    stateLower.includes('chhattisgarh') ||
    stateLower.includes('jharkhand') ||
    (isWithinIndia && lat >= 19.0 && lat <= 24.0 && lon > 81.5 && lon <= 87.5)
  ) {
    return {
      texture: 'Red Clay Loam',
      ph: 6.1,
      organicCarbonPct: 0.62,
      nitrogen: 'Low',
      phosphorus: 'Low',
      potassium: 'Medium',
      regionLabel: 'Eastern Plateau Red & Yellow Soil Belt',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Coastal Andhra / Guntur & Telangana Black & Red Clay Loam
  if (
    districtLower.includes('guntur') ||
    stateLower.includes('andhra') ||
    stateLower.includes('telangana') ||
    (isWithinIndia && lat >= 14.0 && lat <= 19.0 && lon >= 77.5 && lon <= 84.0)
  ) {
    return {
      texture: 'Clay Loam',
      ph: 7.1,
      organicCarbonPct: 0.52,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'High',
      regionLabel: 'Krishna-Godavari & Deccan Upland Zone',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // Tamil Nadu / Interior Karnataka Red Sandy Clay Loam
  if (
    stateLower.includes('tamil nadu') ||
    stateLower.includes('karnataka') ||
    (isWithinIndia && lat >= 8.0 && lat < 15.5)
  ) {
    return {
      texture: 'Sandy Clay Loam',
      ph: 6.7,
      organicCarbonPct: 0.5,
      nitrogen: 'Low',
      phosphorus: 'Medium',
      potassium: 'Medium',
      regionLabel: 'Southern Peninsula Red Loam Zone',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  // International fallback by broad climate latitude belt
  const absLat = Math.abs(lat);
  if (absLat < 18) {
    return {
      texture: 'Clay Loam',
      ph: 6.1,
      organicCarbonPct: 0.85,
      nitrogen: 'Medium',
      phosphorus: 'Low',
      potassium: 'Medium',
      regionLabel: 'Tropical Agricultural Soil Baseline',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }
  if (absLat >= 45) {
    return {
      texture: 'Silt Loam',
      ph: 6.5,
      organicCarbonPct: 1.4,
      nitrogen: 'Medium',
      phosphorus: 'Medium',
      potassium: 'Medium',
      regionLabel: 'Temperate Agricultural Soil Baseline',
      isCustomOverride: false,
      source: 'regional-estimate',
    };
  }

  return {
    texture: 'Loam',
    ph: 6.9,
    organicCarbonPct: 0.72,
    nitrogen: 'Medium',
    phosphorus: 'Medium',
    potassium: 'Medium',
    regionLabel: 'Subtropical Agricultural Soil Baseline',
    isCustomOverride: false,
    source: 'regional-estimate',
  };
}

export function applySoilOverride(
  baseline: SoilProfile,
  override: SoilOverride,
): SoilProfile {
  const clampedPh = Math.min(9.5, Math.max(4.5, Number(override.ph.toFixed(1))));
  const clampedOc = Math.min(3.5, Math.max(0.1, Number(override.organicCarbonPct.toFixed(2))));
  return {
    ...baseline,
    texture: override.texture.trim() || baseline.texture,
    ph: clampedPh,
    nitrogen: override.nitrogen,
    phosphorus: override.phosphorus ?? baseline.phosphorus,
    potassium: override.potassium ?? baseline.potassium,
    organicCarbonPct: clampedOc,
    isCustomOverride: true,
    source: 'soil-card',
  };
}

export interface PhGaugeMetrics {
  clampedPh: number;
  positionPct: number;
  zone: 'Acidic' | 'Optimal' | 'Alkaline';
  amendmentRule: 'lime' | 'gypsum-drainage' | 'maintain';
  amendmentSummary: string;
}

export function calculatePhGaugeMetrics(ph: number): PhGaugeMetrics {
  const minPh = 4.5;
  const maxPh = 9.5;
  const clampedPh = Math.min(maxPh, Math.max(minPh, Number.isFinite(ph) ? ph : 7.0));
  const positionPct = Number((((clampedPh - minPh) / (maxPh - minPh)) * 100).toFixed(1));

  if (clampedPh < 6.0) {
    return {
      clampedPh,
      positionPct,
      zone: 'Acidic',
      amendmentRule: 'lime',
      amendmentSummary:
        'Acidic soil (pH < 6.0): Apply agricultural lime (CaCO₃) or dolomite as per KVK soil test to unlock phosphorus availability.',
    };
  }

  if (clampedPh > 8.5) {
    return {
      clampedPh,
      positionPct,
      zone: 'Alkaline',
      amendmentRule: 'gypsum-drainage',
      amendmentSummary:
        'Strongly alkaline soil (pH > 8.5): Apply agricultural gypsum with organic compost and improve field drainage to leach excess salts.',
    };
  }

  if (clampedPh >= 6.5 && clampedPh <= 7.5) {
    return {
      clampedPh,
      positionPct,
      zone: 'Optimal',
      amendmentRule: 'maintain',
      amendmentSummary:
        'Optimal pH range (6.5–7.5): Maintain soil buffering with farmyard manure (FYM) or green manuring.',
    };
  }

  return {
    clampedPh,
    positionPct,
    zone: clampedPh < 6.5 ? 'Acidic' : 'Alkaline',
    amendmentRule: 'maintain',
    amendmentSummary:
      clampedPh < 6.5
        ? 'Slightly acidic (6.0–6.4): Suitable for most crops; add compost to buffer pH.'
        : 'Mildly alkaline (7.6–8.5): Use FYM and micronutrient chelates (Zn/Fe) to prevent lockup.',
  };
}

export interface SprayEvaluation {
  status: 'Spray-Safe' | 'Hold Spraying';
  maxRainProb48h: number;
  maxWind48h: number;
  avgEt0: number;
  topMoisturePct: number;
  rootMoisturePct: number;
  reason: string;
}

export function moistureToPercent(volumetric: number): number {
  if (!Number.isFinite(volumetric) || volumetric <= 0) return 0;
  const pct = Math.round((volumetric / 0.45) * 100);
  return Math.min(100, Math.max(0, pct));
}

export function evaluateSprayWindow(weather: WeatherTelemetry): SprayEvaluation {
  const next2Days = weather.daily.slice(0, 2);
  const maxRainProb48h = next2Days.reduce(
    (max, day) => Math.max(max, day.precipitationProbMax),
    0,
  );
  const maxWind48h = Math.max(
    weather.current.windSpeed,
    ...next2Days.map((d) => d.windSpeedMax),
  );
  const avgEt0 =
    weather.daily.length > 0
      ? Number(
          (
            weather.daily.reduce((sum, d) => sum + d.et0, 0) / weather.daily.length
          ).toFixed(1),
        )
      : 4.0;
  const topMoisturePct = moistureToPercent(weather.current.soilMoistureTop);
  const rootMoisturePct = moistureToPercent(weather.current.soilMoistureRoot);

  const highRainRisk = maxRainProb48h >= 50 || weather.current.precipitation >= 1.5;
  const highWindRisk = maxWind48h >= 20;

  if (highRainRisk || highWindRisk) {
    const reasons: string[] = [];
    if (highRainRisk) {
      reasons.push(`48h rain probability reaches ${Math.round(maxRainProb48h)}% (wash-off risk)`);
    }
    if (highWindRisk) {
      reasons.push(`wind speed up to ${Math.round(maxWind48h)} km/h (spray drift risk)`);
    }
    return {
      status: 'Hold Spraying',
      maxRainProb48h,
      maxWind48h,
      avgEt0,
      topMoisturePct,
      rootMoisturePct,
      reason: `Hold foliar spraying: ${reasons.join(' and ')}.`,
    };
  }

  return {
    status: 'Spray-Safe',
    maxRainProb48h,
    maxWind48h,
    avgEt0,
    topMoisturePct,
    rootMoisturePct,
    reason: `Calm window with ${Math.round(maxRainProb48h)}% 48h rain chance and ${Math.round(
      maxWind48h,
    )} km/h peak wind. Prefer early morning or late afternoon spraying.`,
  };
}

export function sanitizeExternalUrl(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}
