export type Language = 'en' | 'hi' | 'mr';

export type ActiveTab = 'advisory' | 'scan';

export type CropStage =
  | 'Pre-Sowing'
  | 'Sowing'
  | 'Vegetative'
  | 'Flowering'
  | 'Fruiting/Pod Filling'
  | 'Harvest';

export interface LocationInfo {
  name: string;
  villageOrCity: string;
  district: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
  source: 'gps' | 'preset' | 'search' | 'default';
}

export interface CropSuggestion {
  title: string;
  canonicalName: string;
  localAlias?: string;
  description?: string;
  source: 'alias' | 'wikipedia';
}

export interface LiveCropProfile {
  query: string;
  canonicalName: string;
  localAlias?: string;
  title: string;
  summary: string;
  thumbnailUrl?: string;
  pageUrl?: string;
  category: string;
  source: 'wikipedia-rest' | 'wikipedia-search' | 'fallback';
  fetchedAt: string;
}

export interface CurrentWeather {
  temperature: number;
  humidity: number;
  precipitation: number;
  windSpeed: number;
  soilTemperature: number;
  soilMoistureTop: number; // m3/m3 (0 to ~0.5)
  soilMoistureRoot: number; // m3/m3 (0 to ~0.5)
}

export interface DailyForecast {
  date: string;
  dayLabel: string;
  tempMax: number;
  tempMin: number;
  precipitationSum: number;
  precipitationProbMax: number;
  et0: number;
  windSpeedMax: number;
}

export interface WeatherTelemetry {
  current: CurrentWeather;
  daily: DailyForecast[];
  source: 'open-meteo' | 'fallback';
  fetchedAt: string;
}

export type NitrogenLevel = 'Low' | 'Medium' | 'High';

export type SoilDataSource = 'soilgrids-exact' | 'soilgrids-nearby' | 'regional-estimate' | 'soil-card';

export interface SoilProfile {
  texture: string;
  ph: number;
  organicCarbonPct: number;
  nitrogen: NitrogenLevel;
  phosphorus: NitrogenLevel;
  potassium: NitrogenLevel;
  regionLabel: string;
  isCustomOverride: boolean;
  source?: SoilDataSource;
  clayPct?: number;
  siltPct?: number;
  sandPct?: number;
  depthLabel?: string;
}

export interface SoilOverride {
  texture: string;
  ph: number;
  nitrogen: NitrogenLevel;
  phosphorus?: NitrogenLevel;
  potassium?: NitrogenLevel;
  organicCarbonPct: number;
}

export type SuitabilityVerdict = 'Suitable' | 'Moderate Risk' | 'Not Recommended Now';

export interface AdvisoryResponse {
  suitability: {
    verdict: SuitabilityVerdict;
    reason: string;
    idealPh: string;
    idealTemp: string;
    waterNeed: string;
  };
  soilNutrientPlan: {
    phStatus: string;
    amendmentAction: string;
    organicCarbonGuidance: string;
    npkSplitPlan: string[];
  };
  irrigationSprayPlan: {
    sprayStatus: 'Spray-Safe' | 'Hold Spraying';
    sprayReason: string;
    irrigationSchedule: string;
    weeklyWaterAdvice: string;
  };
  pestDiseaseWatch: {
    riskLevel: 'Low' | 'Moderate' | 'High';
    watchItems: string[];
    preventiveSteps: string[];
    kvkDisclaimer: string;
  };
  generatedAt: string;
  modelUsed: string;
}

export type SymptomTag =
  | 'Brown/Black Spots'
  | 'Leaf Yellowing'
  | 'Leaf Curling'
  | 'Chewed Holes / Pests';

export interface ScanCropResult {
  cropName: string;
  diagnosis: string;
  confidence: 'High' | 'Medium' | 'Low';
  confidencePercent: number;
  imageQualityOk: boolean;
  visibleSymptoms: string[];
  organicAction: string[];
  chemicalGuidance: string;
  kvkDisclaimer: string;
  followUpQuestions: string[];
}

export interface SampleScanCase {
  id: string;
  title: string;
  crop: string;
  subtitle: string;
  imageUrl: string;
  defaultSymptoms: SymptomTag[];
}
