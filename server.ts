import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface ServerSoilProfile {
  texture: string;
  ph: number;
  organicCarbonPct: number;
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  isCustomOverride?: boolean;
  source?: string;
  clayPct?: number;
  siltPct?: number;
  sandPct?: number;
}

interface ServerWeatherTelemetry {
  current: {
    temperature: number;
    humidity: number;
    precipitation: number;
    windSpeed: number;
    soilTemperature: number;
    soilMoistureTop: number;
    soilMoistureRoot: number;
  };
  daily: Array<{
    dayLabel: string;
    tempMax: number;
    tempMin: number;
    precipitationSum: number;
    precipitationProbMax: number;
    et0: number;
    windSpeedMax: number;
  }>;
}

function moistureToPercent(volumetric: number): number {
  if (!Number.isFinite(volumetric) || volumetric <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((volumetric / 0.45) * 100)));
}

function calculatePhGaugeMetrics(ph: number) {
  const clampedPh = Math.min(9.5, Math.max(4.5, Number.isFinite(ph) ? ph : 7.0));
  if (clampedPh < 6.0) {
    return {
      clampedPh,
      zone: 'Acidic' as const,
      amendmentSummary:
        'Acidic soil (pH < 6.0): Apply agricultural lime (CaCO₃) or dolomite as per KVK soil test to unlock phosphorus availability.',
    };
  }
  if (clampedPh > 8.5) {
    return {
      clampedPh,
      zone: 'Alkaline' as const,
      amendmentSummary:
        'Strongly alkaline soil (pH > 8.5): Apply agricultural gypsum with organic compost and improve field drainage to leach excess salts.',
    };
  }
  if (clampedPh >= 6.5 && clampedPh <= 7.5) {
    return {
      clampedPh,
      zone: 'Optimal' as const,
      amendmentSummary:
        'Optimal pH range (6.5–7.5): Maintain soil buffering with farmyard manure (FYM) or green manuring.',
    };
  }
  return {
    clampedPh,
    zone: clampedPh < 6.5 ? ('Acidic' as const) : ('Alkaline' as const),
    amendmentSummary:
      clampedPh < 6.5
        ? 'Slightly acidic (6.0–6.4): Suitable for most crops; add compost to buffer pH.'
        : 'Mildly alkaline (7.6–8.5): Use FYM and micronutrient chelates (Zn/Fe) to prevent lockup.',
  };
}

function evaluateSprayWindow(weather: ServerWeatherTelemetry) {
  const daily = Array.isArray(weather.daily) ? weather.daily : [];
  const next2Days = daily.slice(0, 2);
  const maxRainProb48h = next2Days.reduce(
    (max, day) => Math.max(max, Number(day.precipitationProbMax) || 0),
    0,
  );
  const maxWind48h = Math.max(
    Number(weather.current.windSpeed) || 0,
    ...next2Days.map((d) => Number(d.windSpeedMax) || 0),
  );
  const avgEt0 =
    daily.length > 0
      ? Number(
          (daily.reduce((sum, d) => sum + (Number(d.et0) || 0), 0) / daily.length).toFixed(1),
        )
      : 4.0;
  const topMoisturePct = moistureToPercent(Number(weather.current.soilMoistureTop));
  const rootMoisturePct = moistureToPercent(Number(weather.current.soilMoistureRoot));

  const highRainRisk = maxRainProb48h >= 50 || (Number(weather.current.precipitation) || 0) >= 1.5;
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
      status: 'Hold Spraying' as const,
      maxRainProb48h,
      maxWind48h,
      avgEt0,
      topMoisturePct,
      rootMoisturePct,
      reason: `Hold foliar spraying: ${reasons.join(' and ')}.`,
    };
  }

  return {
    status: 'Spray-Safe' as const,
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL_NAME = 'gemini-3.5-flash-lite';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (Devanagari script, farmer-friendly natural Hindi)',
  mr: 'Marathi (Devanagari script, farmer-friendly natural Marathi)',
};

class ApiKeyConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiKeyConfigError';
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ApiKeyConfigError(
      'Gemini API key is not configured on the server. Please set a valid GEMINI_API_KEY in Settings > Secrets and redeploy.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface FormattedApiError {
  status: number;
  message: string;
}

function extractRawErrorMessage(err: unknown): {
  rawMessage: string;
  code?: number;
  statusText?: string;
} {
  let rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown API error');
  let code: number | undefined;
  let statusText: string | undefined;

  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    if (typeof record.status === 'number') {
      code = record.status;
    } else if (typeof record.code === 'number') {
      code = record.code;
    }
  }

  // @google/genai sometimes embeds JSON like {"error":{"code":400,"message":"...","status":"INVALID_ARGUMENT"}}
  const jsonStart = rawMessage.indexOf('{');
  const jsonEnd = rawMessage.lastIndexOf('}');
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart, jsonEnd + 1)) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') code = parsed.error.code;
        if (typeof parsed.error.status === 'string') statusText = parsed.error.status;
        if (typeof parsed.error.message === 'string' && parsed.error.message.trim()) {
          rawMessage = parsed.error.message.trim();
        }
      } else if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        rawMessage = parsed.message.trim();
      }
    } catch {
      // Keep original rawMessage if nested JSON cannot be parsed
    }
  }

  return { rawMessage, code, statusText };
}

export function formatGeminiApiError(
  err: unknown,
  fallbackMessage = 'Unable to complete AI request right now.',
): FormattedApiError {
  if (err instanceof ApiKeyConfigError) {
    return { status: 403, message: err.message };
  }

  const { rawMessage, code, statusText } = extractRawErrorMessage(err);
  const haystack = `${rawMessage} ${statusText ?? ''}`.toUpperCase();

  if (
    code === 401 ||
    code === 403 ||
    haystack.includes('API_KEY_INVALID') ||
    haystack.includes('API KEY NOT VALID') ||
    haystack.includes('PERMISSION_DENIED') ||
    haystack.includes('UNAUTHENTICATED') ||
    haystack.includes('GEMINI_API_KEY')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key is missing, invalid, or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets and redeploy.',
    };
  }

  if (
    code === 429 ||
    haystack.includes('RESOURCE_EXHAUSTED') ||
    haystack.includes('QUOTA') ||
    haystack.includes('RATE LIMIT')
  ) {
    return {
      status: 429,
      message:
        'AI request limit reached. Please wait a moment and try again, or verify your Gemini API quota in Settings > Secrets.',
    };
  }

  if (code === 404 || haystack.includes('NOT_FOUND')) {
    return {
      status: 404,
      message:
        'The AI model endpoint could not be reached. Please try again or verify your Gemini API access.',
    };
  }

  if (
    code === 502 ||
    code === 503 ||
    code === 504 ||
    haystack.includes('UNAVAILABLE') ||
    haystack.includes('DEADLINE_EXCEEDED') ||
    haystack.includes('OVERLOADED') ||
    haystack.includes('FETCH FAILED') ||
    haystack.includes('ECONNRESET') ||
    haystack.includes('ETIMEDOUT') ||
    haystack.includes('UND_ERR')
  ) {
    return {
      status: 503,
      message: 'The AI service is temporarily busy. Please tap Try Again in a few seconds.',
    };
  }

  if (code === 400 || haystack.includes('INVALID_ARGUMENT')) {
    const cleanDetail = rawMessage.replace(/\s+/g, ' ').trim().slice(0, 180);
    return {
      status: 400,
      message: cleanDetail || 'The AI service could not process this input. Please try again.',
    };
  }

  return {
    status: 500,
    message: fallbackMessage,
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (err instanceof ApiKeyConfigError) {
        throw err;
      }
      const { rawMessage, code, statusText } = extractRawErrorMessage(err);
      const haystack = `${rawMessage} ${statusText ?? ''}`.toUpperCase();

      const isNonRetryable =
        code === 400 ||
        code === 401 ||
        code === 403 ||
        code === 404 ||
        haystack.includes('API_KEY_INVALID') ||
        haystack.includes('API KEY NOT VALID') ||
        haystack.includes('PERMISSION_DENIED') ||
        haystack.includes('INVALID_ARGUMENT');

      const isRetryable =
        !isNonRetryable &&
        (err instanceof SyntaxError ||
          code === 429 ||
          code === 500 ||
          code === 502 ||
          code === 503 ||
          code === 504 ||
          haystack.includes('503') ||
          haystack.includes('502') ||
          haystack.includes('504') ||
          haystack.includes('500') ||
          haystack.includes('429') ||
          haystack.includes('UNAVAILABLE') ||
          haystack.includes('DEADLINE_EXCEEDED') ||
          haystack.includes('RESOURCE_EXHAUSTED') ||
          haystack.includes('FETCH FAILED') ||
          haystack.includes('ECONNRESET') ||
          haystack.includes('ETIMEDOUT') ||
          haystack.includes('UND_ERR') ||
          haystack.includes('EMPTY RESPONSE'));

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const isRateLimit = code === 429 || haystack.includes('RESOURCE_EXHAUSTED') || haystack.includes('429');
      const delayMs = isRateLimit ? 2500 * (attempt + 1) : 900 * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function parseModelJson(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fall through to outermost object extraction
  }

  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  if (startIdx !== -1 && endIdx > startIdx) {
    const extracted = JSON.parse(cleaned.slice(startIdx, endIdx + 1));
    if (extracted && typeof extracted === 'object' && !Array.isArray(extracted)) {
      return extracted as Record<string, unknown>;
    }
  }

  throw new SyntaxError('Model output was not a valid JSON object.');
}

function cleanText(input: unknown, maxLen = 400): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function asStringArray(input: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function normalizeAdvisoryResponse(
  parsed: Record<string, unknown>,
  fallbackSprayStatus: 'Spray-Safe' | 'Hold Spraying',
) {
  const suit = (parsed.suitability ?? {}) as Record<string, unknown>;
  const soil = (parsed.soilNutrientPlan ?? {}) as Record<string, unknown>;
  const irr = (parsed.irrigationSprayPlan ?? {}) as Record<string, unknown>;
  const pest = (parsed.pestDiseaseWatch ?? {}) as Record<string, unknown>;

  const rawVerdict = cleanText(suit.verdict, 40);
  const verdict =
    rawVerdict === 'Suitable' ||
    rawVerdict === 'Moderate Risk' ||
    rawVerdict === 'Not Recommended Now'
      ? rawVerdict
      : 'Moderate Risk';

  const rawSpray = cleanText(irr.sprayStatus, 30);
  const sprayStatus =
    rawSpray === 'Spray-Safe' || rawSpray === 'Hold Spraying' ? rawSpray : fallbackSprayStatus;

  const rawRisk = cleanText(pest.riskLevel, 20);
  const riskLevel =
    rawRisk === 'Low' || rawRisk === 'Moderate' || rawRisk === 'High' ? rawRisk : 'Moderate';

  return {
    suitability: {
      verdict,
      reason: cleanText(suit.reason, 500) || 'Evaluated against local climate and soil conditions.',
      idealPh: cleanText(suit.idealPh, 60) || '6.0–7.5',
      idealTemp: cleanText(suit.idealTemp, 60) || '20–32°C',
      waterNeed: cleanText(suit.waterNeed, 80) || 'Moderate',
    },
    soilNutrientPlan: {
      phStatus: cleanText(soil.phStatus, 180) || 'Active soil pH evaluated',
      amendmentAction:
        cleanText(soil.amendmentAction, 500) ||
        'Maintain soil health with compost and periodic soil testing.',
      organicCarbonGuidance:
        cleanText(soil.organicCarbonGuidance, 400) ||
        'Incorporate farmyard manure (FYM) or compost to sustain organic carbon.',
      npkSplitPlan: asStringArray(soil.npkSplitPlan, [
        'Apply split basal and top-dress NPK dosages based on your latest Soil Health Card.',
      ]),
    },
    irrigationSprayPlan: {
      sprayStatus,
      sprayReason:
        cleanText(irr.sprayReason, 400) ||
        'Timed using the 48-hour rain probability and wind speed forecast.',
      irrigationSchedule:
        cleanText(irr.irrigationSchedule, 400) ||
        'Irrigate lightly when topsoil moisture drops below field capacity.',
      weeklyWaterAdvice:
        cleanText(irr.weeklyWaterAdvice, 400) ||
        'Adjust watering intervals based on daily evapotranspiration (ET0) and rainfall.',
    },
    pestDiseaseWatch: {
      riskLevel,
      watchItems: asStringArray(pest.watchItems, ['Monitor foliage closely for early pest signs.']),
      preventiveSteps: asStringArray(pest.preventiveSteps, [
        'Scout fields twice weekly and prioritize cultural/IPM controls first.',
      ]),
      kvkDisclaimer:
        cleanText(pest.kvkDisclaimer, 400) ||
        'Verify exact pesticide/fungicide label dosage and safety interval with your nearest Krishi Vigyan Kendra (KVK) or agricultural officer.',
    },
  };
}

export function normalizeScanCropResponse(parsed: Record<string, unknown>, cropHint: string) {
  const rawConf = cleanText(parsed.confidence, 20);
  const confidence =
    rawConf === 'High' || rawConf === 'Medium' || rawConf === 'Low' ? rawConf : 'Medium';
  const rawPercent = Number(parsed.confidencePercent);
  const confidencePercent = Number.isFinite(rawPercent)
    ? Math.min(100, Math.max(0, Math.round(rawPercent)))
    : confidence === 'High'
      ? 85
      : confidence === 'Medium'
        ? 65
        : 40;

  return {
    cropName: cleanText(parsed.cropName, 120) || cropHint || 'Crop Foliage',
    diagnosis: cleanText(parsed.diagnosis, 200) || 'Field Inspection Needed',
    confidence,
    confidencePercent,
    imageQualityOk: typeof parsed.imageQualityOk === 'boolean' ? parsed.imageQualityOk : true,
    visibleSymptoms: asStringArray(parsed.visibleSymptoms, [
      'Surface foliage pattern examined from submitted image.',
    ]),
    organicAction: asStringArray(parsed.organicAction, [
      'Isolate affected leaves and maintain good airflow and field sanitation.',
    ]),
    chemicalGuidance:
      cleanText(parsed.chemicalGuidance, 500) ||
      'Consult your local agricultural extension specialist before selecting targeted chemical treatments.',
    kvkDisclaimer:
      cleanText(parsed.kvkDisclaimer, 400) ||
      'Always verify approved active ingredients and exact dosages with your nearest Krishi Vigyan Kendra (KVK) or product label.',
    followUpQuestions: asStringArray(parsed.followUpQuestions, []),
  };
}

const advisorySchema = {
  type: Type.OBJECT,
  properties: {
    suitability: {
      type: Type.OBJECT,
      properties: {
        verdict: {
          type: Type.STRING,
          enum: ['Suitable', 'Moderate Risk', 'Not Recommended Now'],
        },
        reason: {
          type: Type.STRING,
          description: 'Concise 2-line agronomic explanation.',
        },
        idealPh: {
          type: Type.STRING,
          description: 'Short ideal pH range e.g. 6.0–7.5',
        },
        idealTemp: {
          type: Type.STRING,
          description: 'Short ideal temp range e.g. 22–34°C',
        },
        waterNeed: {
          type: Type.STRING,
          description: 'Short water need label e.g. Moderate (500–700mm)',
        },
      },
      required: ['verdict', 'reason', 'idealPh', 'idealTemp', 'waterNeed'],
    },
    soilNutrientPlan: {
      type: Type.OBJECT,
      properties: {
        phStatus: { type: Type.STRING },
        amendmentAction: { type: Type.STRING },
        organicCarbonGuidance: { type: Type.STRING },
        npkSplitPlan: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['phStatus', 'amendmentAction', 'organicCarbonGuidance', 'npkSplitPlan'],
    },
    irrigationSprayPlan: {
      type: Type.OBJECT,
      properties: {
        sprayStatus: {
          type: Type.STRING,
          enum: ['Spray-Safe', 'Hold Spraying'],
        },
        sprayReason: { type: Type.STRING },
        irrigationSchedule: { type: Type.STRING },
        weeklyWaterAdvice: { type: Type.STRING },
      },
      required: ['sprayStatus', 'sprayReason', 'irrigationSchedule', 'weeklyWaterAdvice'],
    },
    pestDiseaseWatch: {
      type: Type.OBJECT,
      properties: {
        riskLevel: {
          type: Type.STRING,
          enum: ['Low', 'Moderate', 'High'],
        },
        watchItems: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        preventiveSteps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        kvkDisclaimer: { type: Type.STRING },
      },
      required: ['riskLevel', 'watchItems', 'preventiveSteps', 'kvkDisclaimer'],
    },
  },
  required: ['suitability', 'soilNutrientPlan', 'irrigationSprayPlan', 'pestDiseaseWatch'],
};

const scanCropSchema = {
  type: Type.OBJECT,
  properties: {
    cropName: { type: Type.STRING },
    diagnosis: { type: Type.STRING },
    confidence: {
      type: Type.STRING,
      enum: ['High', 'Medium', 'Low'],
    },
    confidencePercent: { type: Type.INTEGER },
    imageQualityOk: { type: Type.BOOLEAN },
    visibleSymptoms: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    organicAction: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    chemicalGuidance: { type: Type.STRING },
    kvkDisclaimer: { type: Type.STRING },
    followUpQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'cropName',
    'diagnosis',
    'confidence',
    'confidencePercent',
    'imageQualityOk',
    'visibleSymptoms',
    'organicAction',
    'chemicalGuidance',
    'kvkDisclaimer',
    'followUpQuestions',
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Bounded in-memory TTL cache + in-flight deduplication for /api/advisory
  // Prevents redundant Gemini calls when users reload or toggle back to the same crop/location.
  const ADVISORY_CACHE_TTL_MS = 10 * 60 * 1000;
  const ADVISORY_CACHE_MAX = 80;
  const advisoryCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
  const advisoryInFlight = new Map<string, Promise<Record<string, unknown>>>();

  const SOIL_CACHE_TTL_MS = 15 * 60 * 1000;
  const SOIL_CACHE_MAX = 100;
  const soilCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

  function classifyServerUsdaTexture(clayPct: number, sandPct: number, siltPct: number): string {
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
    if (clay >= 20 && silt < 28 && sand > 45) return 'Sandy Clay Loam';
    if (silt >= 80 && clay < 12) return 'Silt';
    if (silt >= 50) return 'Silt Loam';
    if (clay >= 7 && clay < 27 && silt >= 28 && silt < 50 && sand <= 52) return 'Loam';
    if (sand >= 85 && silt + 1.5 * clay < 15) return 'Sand';
    if (sand >= 70 && silt + 2 * clay < 30) return 'Loamy Sand';
    return 'Sandy Loam';
  }

  async function querySoilGridsPoint(lat: number, lon: number) {
    const url =
      `https://rest.isric.org/soilgrids/v2.0/properties/query?lon=${encodeURIComponent(lon.toFixed(4))}` +
      `&lat=${encodeURIComponent(lat.toFixed(4))}` +
      `&property=phh2o&property=soc&property=nitrogen&property=clay&property=sand&property=silt` +
      `&depth=0-5cm&depth=5-15cm&value=mean`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(6500),
      headers: { Accept: 'application/json', 'User-Agent': 'KrishiAI/1.0' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      properties?: {
        layers?: Array<{
          name?: string;
          unit_measure?: { d_factor?: number };
          depths?: Array<{ label?: string; values?: { mean?: number | null } }>;
        }>;
      };
    };

    const layers = data?.properties?.layers;
    if (!Array.isArray(layers) || layers.length === 0) return null;

    const extracted: Record<string, number> = {};
    for (const layer of layers) {
      if (!layer.name || !Array.isArray(layer.depths)) continue;
      const dFactor = Number(layer.unit_measure?.d_factor) || 1;
      // Depth-weighted mean: 0-5cm (weight 5) and 5-15cm (weight 10) for topsoil 0–15cm root zone
      let weightedSum = 0;
      let totalWeight = 0;
      for (const depth of layer.depths) {
        const val = depth.values?.mean;
        if (typeof val === 'number' && Number.isFinite(val)) {
          const w = depth.label === '5-15cm' ? 10 : 5;
          weightedSum += (val / dFactor) * w;
          totalWeight += w;
        }
      }
      if (totalWeight > 0) {
        extracted[layer.name] = weightedSum / totalWeight;
      }
    }

    if (typeof extracted.phh2o !== 'number') {
      return null;
    }

    const ph = Math.min(9.5, Math.max(4.5, Number(extracted.phh2o.toFixed(1))));
    // SoilGrids soc after d_factor=10 is in g/kg; divide by 10 to convert to % organic carbon
    const organicCarbonPct =
      typeof extracted.soc === 'number'
        ? Math.min(3.5, Math.max(0.1, Number((extracted.soc / 10).toFixed(2))))
        : undefined;
    // SoilGrids nitrogen after d_factor=100 is in g/kg (< 1.0 Low, 1.0–1.8 Medium, > 1.8 High)
    const nitrogenGPerKg = typeof extracted.nitrogen === 'number' ? extracted.nitrogen : undefined;
    const nitrogen =
      nitrogenGPerKg === undefined
        ? undefined
        : nitrogenGPerKg < 1.0
          ? 'Low'
          : nitrogenGPerKg <= 1.8
            ? 'Medium'
            : 'High';

    const clayPct = typeof extracted.clay === 'number' ? Math.round(extracted.clay) : undefined;
    const sandPct = typeof extracted.sand === 'number' ? Math.round(extracted.sand) : undefined;
    const siltPct = typeof extracted.silt === 'number' ? Math.round(extracted.silt) : undefined;
    const texture =
      clayPct !== undefined && sandPct !== undefined && siltPct !== undefined
        ? classifyServerUsdaTexture(clayPct, sandPct, siltPct)
        : undefined;

    return {
      ph,
      organicCarbonPct,
      nitrogen,
      clayPct,
      siltPct,
      sandPct,
      texture,
      depthLabel: '0–15 cm topsoil',
    };
  }

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'krishiai-server' });
  });

  app.get('/api/soil', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      res.status(400).json({ error: 'Valid lat and lon query parameters are required.' });
      return;
    }

    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cached = soilCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    try {
      // Query exact pin and primary rural offset (~9 km) in parallel so urban-masked district
      // centers resolve in a single round-trip instead of waiting sequentially.
      const [exactAttempt, primaryNearbyAttempt] = await Promise.allSettled([
        querySoilGridsPoint(lat, lon),
        querySoilGridsPoint(lat - 0.08, lon - 0.07),
      ]);

      let result = exactAttempt.status === 'fulfilled' ? exactAttempt.value : null;
      let source: 'soilgrids-exact' | 'soilgrids-nearby' = 'soilgrids-exact';

      if (!result && primaryNearbyAttempt.status === 'fulfilled' && primaryNearbyAttempt.value) {
        result = primaryNearbyAttempt.value;
        source = 'soilgrids-nearby';
      }

      if (!result) {
        const [altA, altB] = await Promise.allSettled([
          querySoilGridsPoint(lat + 0.08, lon + 0.07),
          querySoilGridsPoint(lat - 0.08, lon + 0.08),
        ]);
        const fallbackHit =
          (altA.status === 'fulfilled' && altA.value) ||
          (altB.status === 'fulfilled' && altB.value) ||
          null;
        if (fallbackHit) {
          result = fallbackHit;
          source = 'soilgrids-nearby';
        }
      }

      if (!result) {
        res.status(200).json({ found: false });
        return;
      }

      const payload = { found: true, source, ...result };
      if (soilCache.size >= SOIL_CACHE_MAX) {
        const oldest = soilCache.keys().next().value;
        if (oldest) soilCache.delete(oldest);
      }
      soilCache.set(cacheKey, { expiresAt: Date.now() + SOIL_CACHE_TTL_MS, payload });
      res.json(payload);
    } catch (err) {
      console.warn('[KrishiAI /api/soil] SoilGrids lookup unavailable:', err instanceof Error ? err.message : err);
      res.status(200).json({ found: false });
    }
  });

  app.post('/api/advisory', async (req, res) => {
    try {
      const body = req.body ?? {};
      const crop = cleanText(body.crop, 120);
      const liveCropSummary = cleanText(body.liveCropSummary, 600);
      const cropCategory = cleanText(body.cropCategory, 80);
      const growthStage = cleanText(body.growthStage, 60);
      const language = cleanText(body.language, 10) || 'en';
      const location = body.location;
      const weather = body.weather as ServerWeatherTelemetry | undefined;
      const soilProfile = body.soilProfile as ServerSoilProfile | undefined;

      if (!crop || !growthStage || !location || !weather?.current || !soilProfile) {
        res.status(400).json({ error: 'Missing required crop, location, weather, or soil data.' });
        return;
      }

      const safeDaily = Array.isArray(weather.daily) ? weather.daily : [];
      const phMetrics = calculatePhGaugeMetrics(Number(soilProfile.ph));
      const sprayEval = evaluateSprayWindow({ current: weather.current, daily: safeDaily });
      const targetLang = LANGUAGE_NAMES[language] ?? LANGUAGE_NAMES.en;

      const latNum = Number.isFinite(Number(location.lat)) ? Number(location.lat).toFixed(3) : '0.000';
      const lonNum = Number.isFinite(Number(location.lon)) ? Number(location.lon).toFixed(3) : '0.000';

      const cacheKey = JSON.stringify({
        crop: crop.toLowerCase(),
        stage: growthStage,
        lang: language,
        lat: Number(latNum).toFixed(2),
        lon: Number(lonNum).toFixed(2),
        texture: cleanText(soilProfile.texture, 60),
        ph: phMetrics.clampedPh.toFixed(1),
        oc: Number(soilProfile.organicCarbonPct || 0).toFixed(2),
        n: soilProfile.nitrogen,
        spray: sprayEval.status,
        tempBucket: Math.round(Number(weather.current.temperature || 0) / 3),
        humBucket: Math.round(Number(weather.current.humidity || 0) / 10),
      });

      const forceRefresh = Boolean(body.forceRefresh);
      const cached = !forceRefresh ? advisoryCache.get(cacheKey) : undefined;
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const ai = getGeminiClient();

      const prompt = [
        `Generate a structured agricultural advisory for the following live farm context:`,
        `- Crop: ${crop} (${cropCategory || 'Field Crop'})`,
        `- Botanical context: ${liveCropSummary || crop}`,
        `- Current Growth Stage: ${growthStage}`,
        `- Location: ${cleanText(location.name, 140) || 'Farm Location'} (Lat ${latNum}, Lon ${lonNum})`,
        `- Current Weather: Temp ${weather.current.temperature}°C, Humidity ${weather.current.humidity}%, Precip ${weather.current.precipitation}mm, Wind ${weather.current.windSpeed} km/h, Soil Temp ${weather.current.soilTemperature}°C`,
        `- Soil Moisture: Topsoil (0-1cm) ${sprayEval.topMoisturePct}% (${weather.current.soilMoistureTop} m³/m³), Root-Zone (9-27cm) ${sprayEval.rootMoisturePct}% (${weather.current.soilMoistureRoot} m³/m³)`,
        `- 7-Day Weather Forecast Summary: ${
          safeDaily.length > 0
            ? safeDaily
                .map(
                  (d) =>
                    `${d.dayLabel}: ${d.tempMin}-${d.tempMax}°C, Rain ${d.precipitationSum}mm (${d.precipitationProbMax}%), ET0 ${d.et0}mm, Wind ${d.windSpeedMax}km/h`,
                )
                .join(' | ')
            : 'Using current field readings'
        }`,
        `- Deterministic Spray Window Rule: ${sprayEval.status} (${sprayEval.reason})`,
        `- Soil Profile (${
          soilProfile.isCustomOverride
            ? 'Farmer Soil Health Card Lab Values'
            : soilProfile.source === 'soilgrids-exact' || soilProfile.source === 'soilgrids-nearby'
              ? 'ISRIC SoilGrids 250m Measured Topsoil 0–15cm'
              : 'Regional Soil Atlas Estimate'
        }): Texture=${cleanText(soilProfile.texture, 80)}${
          typeof soilProfile.clayPct === 'number' &&
          typeof soilProfile.siltPct === 'number' &&
          typeof soilProfile.sandPct === 'number'
            ? ` (Clay ${soilProfile.clayPct}%, Silt ${soilProfile.siltPct}%, Sand ${soilProfile.sandPct}%)`
            : ''
        }, pH=${phMetrics.clampedPh} (${phMetrics.zone}), Organic Carbon=${soilProfile.organicCarbonPct}%, N=${soilProfile.nitrogen}, P=${soilProfile.phosphorus}, K=${soilProfile.potassium}`,
        `- Deterministic pH Amendment Rule: ${phMetrics.amendmentSummary}`,
        ``,
        `Rules:`,
        `1. Write ALL descriptive text values in ${targetLang}.`,
        `2. Keep exact English enum values for verdict ('Suitable' | 'Moderate Risk' | 'Not Recommended Now'), sprayStatus ('${sprayEval.status}'), and riskLevel ('Low' | 'Moderate' | 'High').`,
        `3. In soilNutrientPlan, strictly follow the pH amendment logic: recommend agricultural lime if pH < 6.0, gypsum + drainage if pH > 8.5, and give 2-3 concise split N-P-K bullets suited to the ${growthStage} stage and Organic Carbon %.`,
        `4. In irrigationSprayPlan, set sprayStatus to '${sprayEval.status}' and tie advice directly to the 48h rain probability (${sprayEval.maxRainProb48h}%), wind (${sprayEval.maxWind48h} km/h), soil moisture (${sprayEval.topMoisturePct}% topsoil / ${sprayEval.rootMoisturePct}% root-zone), and ET0 (${sprayEval.avgEt0} mm/day).`,
        `5. In pestDiseaseWatch, list 2-3 crop-specific pests/diseases favored by current humidity (${weather.current.humidity}%) & temperature (${weather.current.temperature}°C), 2-3 preventive IPM actions, and a clear KVK (Krishi Vigyan Kendra) / local agronomist dosage verification disclaimer.`,
        `6. Keep every sentence crisp, practical, and scannable for farmers on mobile.`,
      ].join('\n');

      const existingPromise = !forceRefresh ? advisoryInFlight.get(cacheKey) : undefined;
      const responsePromise =
        existingPromise ??
        (async () => {
          const runAdvisoryWithModel = (modelName: string) =>
            withRetry(
              async () => {
                const response = await ai.models.generateContent({
                  model: modelName,
                  contents: prompt,
                  config: {
                    systemInstruction:
                      'You are KrishiAI, a practical, science-backed senior agronomist assisting farmers worldwide and across India. Output valid JSON strictly matching the schema. Never invent unsafe chemical dosages; always remind farmers to verify label dosages with their nearest Krishi Vigyan Kendra (KVK) or agricultural officer.',
                    responseMimeType: 'application/json',
                    responseSchema: advisorySchema,
                    thinkingConfig: {
                      thinkingLevel:
                        modelName === MODEL_NAME ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
                    },
                  },
                });

                const rawJson = (response.text ?? '').trim();
                if (!rawJson) {
                  throw new Error('Empty response from Gemini advisory engine.');
                }
                const parsed = parseModelJson(rawJson);
                const normalized = normalizeAdvisoryResponse(parsed, sprayEval.status);
                return {
                  ...normalized,
                  generatedAt: new Date().toISOString(),
                  modelUsed: modelName,
                };
              },
              1,
            );

          try {
            return await runAdvisoryWithModel(MODEL_NAME);
          } catch (primaryErr) {
            const formatted = formatGeminiApiError(primaryErr);
            if (formatted.status === 429 || formatted.status === 503 || formatted.status === 404) {
              console.warn(
                `[KrishiAI /api/advisory] Primary model ${MODEL_NAME} returned ${formatted.status}; failing over to ${FALLBACK_MODEL_NAME}.`,
              );
              return await runAdvisoryWithModel(FALLBACK_MODEL_NAME);
            }
            throw primaryErr;
          }
        })();

      if (!existingPromise) {
        advisoryInFlight.set(cacheKey, responsePromise);
      }

      let resultPayload: Record<string, unknown>;
      try {
        resultPayload = await responsePromise;
      } finally {
        if (!existingPromise) {
          advisoryInFlight.delete(cacheKey);
        }
      }

      if (advisoryCache.size >= ADVISORY_CACHE_MAX) {
        const oldestKey = advisoryCache.keys().next().value;
        if (oldestKey) advisoryCache.delete(oldestKey);
      }
      advisoryCache.set(cacheKey, {
        expiresAt: Date.now() + ADVISORY_CACHE_TTL_MS,
        payload: resultPayload,
      });

      res.json(resultPayload);
    } catch (err) {
      console.error('[KrishiAI /api/advisory] Error:', err);
      const formatted = formatGeminiApiError(
        err,
        'Unable to generate AI advisory right now. Please tap Try Again.',
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/scan-crop', async (req, res) => {
    try {
      const body = req.body ?? {};
      let imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      let mimeType = cleanText(body.mimeType, 40).toLowerCase();

      // Strip accidental data URL prefix if present
      const dataUrlMatch = /^data:([^;]+);base64,(.+)$/i.exec(imageBase64);
      if (dataUrlMatch) {
        if (!mimeType) mimeType = dataUrlMatch[1].toLowerCase();
        imageBase64 = dataUrlMatch[2].trim();
      }

      const cropHint = cleanText(body.cropHint, 80);
      const language = cleanText(body.language, 10) || 'en';
      const symptoms = Array.isArray(body.symptoms)
        ? body.symptoms.filter((s: unknown): s is string => typeof s === 'string').slice(0, 6)
        : [];

      if (!imageBase64 || imageBase64.length < 100) {
        res.status(400).json({ error: 'Please provide a valid leaf or stem photo to analyze.' });
        return;
      }

      if (mimeType === 'image/jpg') {
        mimeType = 'image/jpeg';
      }

      if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image format. Please upload JPG, PNG, or WebP.' });
        return;
      }

      const targetLang = LANGUAGE_NAMES[language] ?? LANGUAGE_NAMES.en;
      const ai = getGeminiClient();

      const promptText = [
        `Inspect this plant leaf/stem photograph as an experienced plant pathologist and agricultural extension officer.`,
        cropHint
          ? `Farmer crop hint: ${cropHint}`
          : 'Crop name not provided — identify the crop from foliage if visible.',
        symptoms.length > 0
          ? `Farmer reported symptoms: ${symptoms.join(', ')}`
          : 'No extra symptom tags selected.',
        ``,
        `Instructions:`,
        `1. Write all descriptive text in ${targetLang}. Keep confidence enum strictly 'High' | 'Medium' | 'Low'.`,
        `2. Identify the crop and most likely disease, pest damage, or nutrient deficiency (or Healthy if no pathology is present).`,
        `3. Provide 2-4 crisp visibleSymptoms directly observed in the image.`,
        `4. Provide 2-3 immediate organicAction low-cost steps (e.g., pruning infected leaves, neem oil spray, sticky traps, drainage/spacing).`,
        `5. Provide targeted chemicalGuidance mentioning the active ingredient group/type without prescribing dangerous unverified doses, plus a clear kvkDisclaimer advising label & Krishi Vigyan Kendra (KVK) dosage verification.`,
        `6. If the photo is blurry, dark, distant, or confidence is Medium/Low, set imageQualityOk accordingly and include exactly 2 short, helpful followUpQuestions for the farmer. If confidence is High and photo is clear, you may still include 0-2 quick field verification questions.`,
      ].join('\n');

      const runScanWithModel = (modelName: string) =>
        withRetry(
          async () => {
            const response = await ai.models.generateContent({
              model: modelName,
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType,
                      data: imageBase64,
                    },
                  },
                  { text: promptText },
                ],
              },
              config: {
                systemInstruction:
                  'You are KrishiAI Plant Pathology Vision. Return strictly valid JSON matching the schema. Be honest about image clarity and uncertainty. Never hallucinate symptoms that are not visible.',
                responseMimeType: 'application/json',
                responseSchema: scanCropSchema,
                thinkingConfig: {
                  thinkingLevel:
                    modelName === MODEL_NAME ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
                },
              },
            });

            const rawJson = (response.text ?? '').trim();
            if (!rawJson) {
              throw new Error('Empty response from visual crop scanner.');
            }
            return parseModelJson(rawJson);
          },
          1,
        );

      let parsed: Record<string, unknown>;
      try {
        parsed = await runScanWithModel(MODEL_NAME);
      } catch (primaryErr) {
        const formatted = formatGeminiApiError(primaryErr);
        if (formatted.status === 429 || formatted.status === 503 || formatted.status === 404) {
          console.warn(
            `[KrishiAI /api/scan-crop] Primary model ${MODEL_NAME} returned ${formatted.status}; failing over to ${FALLBACK_MODEL_NAME}.`,
          );
          parsed = await runScanWithModel(FALLBACK_MODEL_NAME);
        } else {
          throw primaryErr;
        }
      }

      res.json(normalizeScanCropResponse(parsed, cropHint));
    } catch (err) {
      console.error('[KrishiAI /api/scan-crop] Error:', err);
      const formatted = formatGeminiApiError(
        err,
        'Unable to analyze the crop photo right now. Please try again.',
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Ensure JSON body parser errors (413 Payload Too Large, malformed JSON) always return JSON
  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (!err) {
        next();
        return;
      }
      if (req.path.startsWith('/api/')) {
        if (err.type === 'entity.too.large' || err.status === 413) {
          res.status(413).json({
            error: 'Image file is too large for upload. Please capture or choose a smaller photo.',
          });
          return;
        }
        if (err.type === 'entity.parse.failed' || err.status === 400) {
          res.status(400).json({ error: 'Invalid request payload sent to the AI server.' });
          return;
        }
        console.error('[KrishiAI API Middleware Error]:', err);
        res.status(err.status || 500).json({ error: 'Unexpected server error. Please try again.' });
        return;
      }
      next(err);
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KrishiAI server running on http://0.0.0.0:${PORT}`);
  });
}

const isDirectExecution =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  startServer();
}
