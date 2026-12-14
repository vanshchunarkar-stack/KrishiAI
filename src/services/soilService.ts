import type { NitrogenLevel, SoilDataSource, SoilProfile } from '../types/krishi';
import { estimateRegionalSoilProfile } from '../utils/agronomy';

interface SoilApiResponse {
  found?: boolean;
  source?: SoilDataSource;
  ph?: number;
  organicCarbonPct?: number;
  nitrogen?: NitrogenLevel;
  texture?: string;
  clayPct?: number;
  siltPct?: number;
  sandPct?: number;
  depthLabel?: string;
}

export async function fetchHyperlocalSoilProfile(
  lat: number,
  lon: number,
  state?: string,
  district?: string,
  signal?: AbortSignal,
): Promise<SoilProfile> {
  const regionalFallback = estimateRegionalSoilProfile(lat, lon, state, district);

  const timeoutController = new AbortController();
  const timer = globalThis.setTimeout(() => timeoutController.abort(), 12000);
  const onParentAbort = () => timeoutController.abort();
  signal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const response = await fetch(
      `/api/soil?lat=${encodeURIComponent(lat.toFixed(4))}&lon=${encodeURIComponent(lon.toFixed(4))}`,
      { signal: timeoutController.signal },
    );
    if (!response.ok) {
      return regionalFallback;
    }

    const data = (await response.json()) as SoilApiResponse;
    if (!data?.found || typeof data.ph !== 'number') {
      return regionalFallback;
    }

    return {
      ...regionalFallback,
      texture: data.texture || regionalFallback.texture,
      ph: Number(data.ph.toFixed(1)),
      organicCarbonPct:
        typeof data.organicCarbonPct === 'number'
          ? Number(data.organicCarbonPct.toFixed(2))
          : regionalFallback.organicCarbonPct,
      nitrogen: data.nitrogen || regionalFallback.nitrogen,
      clayPct: typeof data.clayPct === 'number' ? data.clayPct : undefined,
      siltPct: typeof data.siltPct === 'number' ? data.siltPct : undefined,
      sandPct: typeof data.sandPct === 'number' ? data.sandPct : undefined,
      depthLabel: data.depthLabel || '0–15 cm topsoil',
      source: data.source || 'soilgrids-exact',
      isCustomOverride: false,
    };
  } catch {
    return regionalFallback;
  } finally {
    globalThis.clearTimeout(timer);
    signal?.removeEventListener('abort', onParentAbort);
  }
}
