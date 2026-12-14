import { INDIAN_DISTRICT_PRESETS } from '../data/cropAliases';
import type { LocationInfo } from '../types/krishi';

interface NominatimAddress {
  village?: string;
  town?: string;
  city?: string;
  suburb?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country?: string;
}

interface NominatimResult {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddress;
}

function parseNominatimToLocation(
  data: NominatimResult,
  lat: number,
  lon: number,
  source: LocationInfo['source'],
): LocationInfo {
  const addr = data.address ?? {};
  const villageOrCity =
    addr.village || addr.town || addr.city || addr.suburb || addr.county || 'Farm Location';
  const district = (addr.state_district || addr.county || villageOrCity)
    .replace(/\s+District$/i, '')
    .trim();
  const state = addr.state || '';
  const country = addr.country || 'India';

  const parts = [villageOrCity, district !== villageOrCity ? district : '', state].filter(Boolean);
  const name = parts.join(', ') || data.display_name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`;

  return {
    name,
    villageOrCity,
    district,
    state,
    country,
    lat,
    lon,
    source,
  };
}

export async function reverseGeocode(lat: number, lon: number): Promise<LocationInfo> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      lat,
    )}&lon=${encodeURIComponent(lon)}&addressdetails=1`;
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Reverse geocode HTTP ${response.status}`);
    }
    const data = (await response.json()) as NominatimResult;
    return parseNominatimToLocation(data, lat, lon, 'gps');
  } catch {
    return {
      name: `GPS (${lat.toFixed(3)}°N, ${lon.toFixed(3)}°E)`,
      villageOrCity: `Lat ${lat.toFixed(2)}, Lon ${lon.toFixed(2)}`,
      district: 'Detected Coordinates',
      state: 'Live GPS',
      country: '',
      lat,
      lon,
      source: 'gps',
    };
  }
}

export async function searchLocations(query: string): Promise<LocationInfo[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(
    trimmed,
  )}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error('Location search service is temporarily unavailable.');
  }
  const results = (await response.json()) as NominatimResult[];
  return results
    .filter((item) => item.lat && item.lon)
    .map((item) =>
      parseNominatimToLocation(item, Number(item.lat), Number(item.lon), 'search'),
    );
}

export function detectBrowserGps(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GPS is not supported in this browser. Please select a district or search manually.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(new Error('Location permission was denied. Pick a district preset or search your town below.'));
        } else if (error.code === error.TIMEOUT) {
          reject(new Error('GPS signal timed out. Try again or pick a district below.'));
        } else {
          reject(new Error('Unable to detect GPS coordinates right now. Choose a location manually.'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

export function getDefaultLocation(): LocationInfo {
  return { ...INDIAN_DISTRICT_PRESETS[0], source: 'default' };
}
