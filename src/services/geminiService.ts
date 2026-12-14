import type {
  AdvisoryResponse,
  CropStage,
  Language,
  LiveCropProfile,
  LocationInfo,
  ScanCropResult,
  SoilProfile,
  SymptomTag,
  WeatherTelemetry,
} from '../types/krishi';

export interface AdvisoryRequestPayload {
  crop: string;
  liveCropSummary: string;
  cropCategory: string;
  growthStage: CropStage;
  language: Language;
  location: LocationInfo;
  weather: WeatherTelemetry;
  soilProfile: SoilProfile;
  forceRefresh?: boolean;
}

export interface ScanCropRequestPayload {
  imageBase64: string;
  mimeType: string;
  cropHint?: string;
  symptoms: SymptomTag[];
  language: Language;
}

async function parseApiError(response: Response): Promise<string> {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    try {
      const body = (await response.json()) as { error?: string };
      if (typeof body?.error === 'string' && body.error.trim()) {
        return body.error.trim();
      }
    } catch {
      // Fall through to status-based messages
    }
  }

  switch (response.status) {
    case 413:
      return 'Photo is too large to upload. Please capture or choose a smaller image.';
    case 429:
      return 'AI request limit reached. Please wait a moment and try again.';
    case 502:
    case 503:
    case 504:
      return 'The AI service is temporarily busy or warming up. Please tap Try Again in a few seconds.';
    default:
      return `AI request failed (HTTP ${response.status}). Please tap Try Again.`;
  }
}

async function postJsonWithTimeout<T>(
  url: string,
  payload: unknown,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal?.aborted) {
    globalThis.clearTimeout(timer);
    throw new DOMException('Request aborted', 'AbortError');
  }
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(await parseApiError(response));
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      throw new Error('Unexpected response from AI server. Please tap Try Again.');
    }

    return (await response.json()) as T;
  } catch (err) {
    if (timedOut) {
      throw new Error('The AI request took too long to respond. Please tap Try Again.');
    }
    if (externalSignal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      throw err;
    }
    if (err instanceof TypeError) {
      throw new Error('Unable to reach the AI server. Please check your internet connection and try again.');
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function generateCropAdvisory(
  payload: AdvisoryRequestPayload,
  signal?: AbortSignal,
): Promise<AdvisoryResponse> {
  return postJsonWithTimeout<AdvisoryResponse>('/api/advisory', payload, 75000, signal);
}

export async function analyzeCropLeafImage(
  payload: ScanCropRequestPayload,
  signal?: AbortSignal,
): Promise<ScanCropResult> {
  return postJsonWithTimeout<ScanCropResult>('/api/scan-crop', payload, 75000, signal);
}

export function buildAdvisoryPayload(args: {
  cropProfile: LiveCropProfile;
  growthStage: CropStage;
  language: Language;
  location: LocationInfo;
  weather: WeatherTelemetry;
  soilProfile: SoilProfile;
}): AdvisoryRequestPayload {
  return {
    crop: args.cropProfile.canonicalName,
    liveCropSummary: args.cropProfile.summary,
    cropCategory: args.cropProfile.category,
    growthStage: args.growthStage,
    language: args.language,
    location: args.location,
    weather: args.weather,
    soilProfile: args.soilProfile,
  };
}
