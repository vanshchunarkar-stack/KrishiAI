import type {
  CropStage,
  Language,
  LocationInfo,
  NitrogenLevel,
  ScanCropResult,
  SoilProfile,
} from '../types/krishi';

// Verbatim blueprint constraints synchronized with firebase-blueprint.json and firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  UID_MAX: 128,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 254,
  SELECTED_CROP_MAX: 120,
  LOCATION_NAME_MAX: 160,
  LOCATION_DISTRICT_MAX: 100,
  LOCATION_STATE_MAX: 100,
  SOIL_TEXTURE_MAX: 100,
  SOIL_PH_MIN: 4.5,
  SOIL_PH_MAX: 9.5,
  SOIL_OC_MIN: 0.1,
  SOIL_OC_MAX: 3.5,
  SCAN_CROP_MAX: 100,
  SCAN_DIAGNOSIS_MAX: 180,
  SCAN_SYMPTOMS_MAX_COUNT: 6,
  SCAN_SYMPTOM_ITEM_MAX: 120,
  SCAN_ORGANIC_SUMMARY_MAX: 400,
} as const;

export const ALLOWED_LANGUAGES = new Set<Language>(['en', 'hi', 'mr']);
export const ALLOWED_STAGES = new Set<CropStage>([
  'Pre-Sowing',
  'Sowing',
  'Vegetative',
  'Flowering',
  'Fruiting/Pod Filling',
  'Harvest',
]);
export const ALLOWED_NITROGEN = new Set<NitrogenLevel>(['Low', 'Medium', 'High']);
export const ALLOWED_CONFIDENCE = new Set<'High' | 'Medium' | 'Low'>(['High', 'Medium', 'Low']);

export interface FarmerProfilePayload {
  uid: string;
  displayName: string;
  email: string;
  language: Language;
  selectedCrop: string;
  growthStage: CropStage;
  locationName: string;
  locationDistrict: string;
  locationState: string;
  locationLat: number;
  locationLon: number;
  hasSoilOverride: boolean;
  soilTexture: string;
  soilPh: number;
  soilNitrogen: NitrogenLevel;
  soilOrganicCarbonPct: number;
}

export interface CropScanPayload {
  uid: string;
  cropName: string;
  diagnosis: string;
  confidence: 'High' | 'Medium' | 'Low';
  confidencePercent: number;
  symptoms: string[];
  organicSummary: string;
}

function clampString(value: string, maxLen: number, fallback: string): string {
  const cleaned = (value || '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function isValidFirestoreDocId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.UID_MAX &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id)
  );
}

export function buildSafeFarmerProfilePayload(args: {
  uid: string;
  displayName: string | null | undefined;
  email: string;
  language: Language;
  selectedCrop: string;
  growthStage: CropStage;
  location: LocationInfo;
  soil: SoilProfile;
}): FarmerProfilePayload {
  const safeNameFallback = args.email.split('@')[0] || 'Farmer';
  return {
    uid: args.uid.trim().slice(0, BLUEPRINT_LIMITS.UID_MAX),
    displayName: clampString(
      args.displayName || '',
      BLUEPRINT_LIMITS.DISPLAY_NAME_MAX,
      safeNameFallback.slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
    ),
    email: clampString(args.email, BLUEPRINT_LIMITS.EMAIL_MAX, ''),
    language: ALLOWED_LANGUAGES.has(args.language) ? args.language : 'en',
    selectedCrop: clampString(args.selectedCrop, BLUEPRINT_LIMITS.SELECTED_CROP_MAX, 'Cotton'),
    growthStage: ALLOWED_STAGES.has(args.growthStage) ? args.growthStage : 'Vegetative',
    locationName: clampString(
      args.location.name,
      BLUEPRINT_LIMITS.LOCATION_NAME_MAX,
      'Nagpur, Maharashtra',
    ),
    locationDistrict: clampString(
      args.location.district || args.location.villageOrCity,
      BLUEPRINT_LIMITS.LOCATION_DISTRICT_MAX,
      'Nagpur',
    ),
    locationState: (args.location.state || '').trim().slice(0, BLUEPRINT_LIMITS.LOCATION_STATE_MAX),
    locationLat: clampNumber(args.location.lat, -90, 90, 21.1458),
    locationLon: clampNumber(args.location.lon, -180, 180, 79.0882),
    hasSoilOverride: Boolean(args.soil.isCustomOverride),
    soilTexture: clampString(
      args.soil.texture,
      BLUEPRINT_LIMITS.SOIL_TEXTURE_MAX,
      'Black Cotton Soil (Vertisol Clay)',
    ),
    soilPh: Number(
      clampNumber(
        args.soil.ph,
        BLUEPRINT_LIMITS.SOIL_PH_MIN,
        BLUEPRINT_LIMITS.SOIL_PH_MAX,
        7.0,
      ).toFixed(1),
    ),
    soilNitrogen: ALLOWED_NITROGEN.has(args.soil.nitrogen) ? args.soil.nitrogen : 'Medium',
    soilOrganicCarbonPct: Number(
      clampNumber(
        args.soil.organicCarbonPct,
        BLUEPRINT_LIMITS.SOIL_OC_MIN,
        BLUEPRINT_LIMITS.SOIL_OC_MAX,
        0.55,
      ).toFixed(2),
    ),
  };
}

export function buildSafeCropScanPayload(
  uid: string,
  scan: ScanCropResult,
): CropScanPayload {
  const symptoms = (scan.visibleSymptoms || [])
    .map((s) => String(s || '').trim().slice(0, BLUEPRINT_LIMITS.SCAN_SYMPTOM_ITEM_MAX))
    .filter((s) => s.length > 0)
    .slice(0, BLUEPRINT_LIMITS.SCAN_SYMPTOMS_MAX_COUNT);

  const organicJoined = (scan.organicAction || []).join(' • ');

  return {
    uid: uid.trim().slice(0, BLUEPRINT_LIMITS.UID_MAX),
    cropName: clampString(scan.cropName, BLUEPRINT_LIMITS.SCAN_CROP_MAX, 'Crop'),
    diagnosis: clampString(scan.diagnosis, BLUEPRINT_LIMITS.SCAN_DIAGNOSIS_MAX, 'Leaf Inspection'),
    confidence: ALLOWED_CONFIDENCE.has(scan.confidence) ? scan.confidence : 'Medium',
    confidencePercent: Math.round(clampNumber(scan.confidencePercent, 0, 100, 75)),
    symptoms,
    organicSummary: clampString(
      organicJoined,
      BLUEPRINT_LIMITS.SCAN_ORGANIC_SUMMARY_MAX,
      'Inspect foliage closely and consult local KVK for confirmation.',
    ),
  };
}
