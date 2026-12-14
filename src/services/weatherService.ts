import type { DailyForecast, WeatherTelemetry } from '../types/krishi';

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    wind_speed_10m?: number;
    soil_temperature_0cm?: number;
    soil_moisture_0_to_1cm?: number;
    soil_moisture_9_to_27cm?: number;
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
    et0_fao_evapotranspiration?: number[];
    wind_speed_10m_max?: number[];
  };
}

function formatDayLabel(isoDate: string, idx: number): string {
  if (idx === 0) return 'Today';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', { weekday: 'short' });
}

function buildFallbackWeather(): WeatherTelemetry {
  const today = new Date();
  const daily: DailyForecast[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    return {
      date: iso,
      dayLabel: formatDayLabel(iso, i),
      tempMax: 31 + (i % 3),
      tempMin: 19 + (i % 2),
      precipitationSum: i === 2 ? 4.2 : 0.4,
      precipitationProbMax: i === 2 ? 55 : 15 + i * 4,
      et0: 4.3,
      windSpeedMax: 11 + (i % 4),
    };
  });

  return {
    current: {
      temperature: 30.2,
      humidity: 54,
      precipitation: 0,
      windSpeed: 9.8,
      soilTemperature: 28.4,
      soilMoistureTop: 0.21,
      soilMoistureRoot: 0.28,
    },
    daily,
    source: 'fallback',
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchWeatherTelemetry(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<WeatherTelemetry> {
  const currentFields = [
    'temperature_2m',
    'relative_humidity_2m',
    'precipitation',
    'wind_speed_10m',
    'soil_temperature_0cm',
    'soil_moisture_0_to_1cm',
    'soil_moisture_9_to_27cm',
  ].join(',');

  const dailyFields = [
    'temperature_2m_max',
    'temperature_2m_min',
    'precipitation_sum',
    'precipitation_probability_max',
    'et0_fao_evapotranspiration',
    'wind_speed_10m_max',
  ].join(',');

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    lat,
  )}&longitude=${encodeURIComponent(
    lon,
  )}&current=${currentFields}&daily=${dailyFields}&timezone=auto&forecast_days=7`;

  const timeoutController = new AbortController();
  const timeoutId = globalThis.setTimeout(() => timeoutController.abort(), 6500);
  const onParentAbort = () => timeoutController.abort();
  signal?.addEventListener('abort', onParentAbort);

  try {
    const response = await fetch(url, { signal: timeoutController.signal });
    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }
    const data = (await response.json()) as OpenMeteoResponse;
    const c = data.current;
    const d = data.daily;

    if (!c || !d || !Array.isArray(d.time) || d.time.length === 0) {
      throw new Error('Incomplete Open-Meteo payload');
    }

    const daily: DailyForecast[] = d.time.map((iso, i) => ({
      date: iso,
      dayLabel: formatDayLabel(iso, i),
      tempMax: Number((d.temperature_2m_max?.[i] ?? 30).toFixed(1)),
      tempMin: Number((d.temperature_2m_min?.[i] ?? 18).toFixed(1)),
      precipitationSum: Number((d.precipitation_sum?.[i] ?? 0).toFixed(1)),
      precipitationProbMax: Math.round(d.precipitation_probability_max?.[i] ?? 0),
      et0: Number((d.et0_fao_evapotranspiration?.[i] ?? 4.0).toFixed(1)),
      windSpeedMax: Number((d.wind_speed_10m_max?.[i] ?? 10).toFixed(1)),
    }));

    return {
      current: {
        temperature: Number((c.temperature_2m ?? 29).toFixed(1)),
        humidity: Math.round(c.relative_humidity_2m ?? 50),
        precipitation: Number((c.precipitation ?? 0).toFixed(1)),
        windSpeed: Number((c.wind_speed_10m ?? 8).toFixed(1)),
        soilTemperature: Number((c.soil_temperature_0cm ?? 27).toFixed(1)),
        soilMoistureTop: Number((c.soil_moisture_0_to_1cm ?? 0.22).toFixed(3)),
        soilMoistureRoot: Number((c.soil_moisture_9_to_27cm ?? 0.28).toFixed(3)),
      },
      daily,
      source: 'open-meteo',
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return buildFallbackWeather();
  } finally {
    globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}
