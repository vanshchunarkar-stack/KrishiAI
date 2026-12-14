import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Loader2,
  MapPin,
  Search,
} from 'lucide-react';
import { INDIAN_DISTRICT_PRESETS } from '../data/cropAliases';
import type { UIStrings } from '../data/translations';
import type { LocationInfo } from '../types/krishi';
import { searchLocations } from '../services/locationService';

interface LocationHeroProps {
  location: LocationInfo;
  gpsLoading: boolean;
  gpsError: string | null;
  onDetectGps: () => void;
  onSelectLocation: (loc: LocationInfo) => void;
  t: UIStrings;
}

export function LocationHero({
  location,
  gpsLoading,
  gpsError,
  onDetectGps,
  onSelectLocation,
  t,
}: LocationHeroProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<LocationInfo[]>([]);

  const handleManualSearch = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;

    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchLocations(trimmed);
      setResults(found);
      if (found.length === 0) {
        setSearchError(`No locations matched "${trimmed}". Try a nearby district or town.`);
      }
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to reach OpenStreetMap search.',
      );
    } finally {
      setSearching(false);
    }
  };

  const handleChooseLocation = (loc: LocationInfo) => {
    onSelectLocation(loc);
    setDrawerOpen(false);
    setResults([]);
    setSearchQuery('');
    setSearchError(null);
  };

  return (
    <section
      aria-label="Farm location"
      className="botanical-hero-mesh rounded-3xl p-5 sm:p-7 text-white shadow-[0_14px_38px_rgba(15,41,30,0.16)] overflow-hidden"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 text-emerald-200/90 text-xs font-medium">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.heroEyebrow}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-emerald-100/80">
              {location.lat.toFixed(2)}°N, {location.lon.toFixed(2)}°E
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
            {location.villageOrCity}
            {location.state ? `, ${location.state}` : ''}
          </h1>

          <p className="text-sm text-emerald-100/85">
            {location.district && location.district !== location.villageOrCity
              ? `${location.district} District · `
              : ''}
            {location.country || 'India'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onDetectGps}
            disabled={gpsLoading}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.99] text-emerald-950 font-display font-bold text-xs sm:text-sm shadow-md shadow-emerald-950/20 transition-all duration-150 disabled:opacity-70 cursor-pointer whitespace-nowrap"
          >
            {gpsLoading ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{gpsLoading ? t.detectingGps : t.detectGps}</span>
          </button>

          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-medium text-xs sm:text-sm transition-all duration-150 cursor-pointer whitespace-nowrap"
          >
            <span className="truncate">{drawerOpen ? t.closeSearch : t.changePlace}</span>
            {drawerOpen ? (
              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {gpsError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-amber-400/15 border border-amber-300/35 text-amber-100 text-xs sm:text-sm"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span>{gpsError}</span>
        </div>
      )}

      {drawerOpen && (
        <div className="mt-5 pt-5 border-t border-white/15 space-y-4">
          <form onSubmit={handleManualSearch} className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor="manual-location-input" className="sr-only">
              {t.searchLocationPlaceholder}
            </label>
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-emerald-200/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="manual-location-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchLocationPlaceholder}
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-2xl bg-white/12 border border-white/20 text-white placeholder:text-emerald-100/60 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
              />
            </div>
            <button
              type="submit"
              disabled={searching || searchQuery.trim().length < 2}
              className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-white text-[#0F291E] font-semibold text-sm hover:bg-emerald-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {searching ? '...' : t.searchButton}
            </button>
          </form>

          {searchError && (
            <p className="text-xs text-amber-200">{searchError}</p>
          )}

          {results.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {results.map((item, idx) => (
                <button
                  key={`${item.lat}-${item.lon}-${idx}`}
                  type="button"
                  onClick={() => handleChooseLocation(item)}
                  className="text-left px-3.5 py-2.5 rounded-2xl bg-white/12 hover:bg-white/22 border border-white/15 transition-colors cursor-pointer"
                >
                  <div className="text-sm font-semibold text-white truncate">{item.name}</div>
                  <div className="text-[11px] text-emerald-100/75 tabular-nums">
                    {item.lat.toFixed(2)}°N, {item.lon.toFixed(2)}°E
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-medium text-emerald-100/80">{t.quickDistricts}</div>
            <div className="flex flex-wrap gap-2">
              {INDIAN_DISTRICT_PRESETS.map((preset) => {
                const isSelected =
                  preset.district.toLowerCase() === location.district.toLowerCase();
                return (
                  <button
                    key={preset.district}
                    type="button"
                    onClick={() => handleChooseLocation(preset)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-emerald-400 text-emerald-950 shadow-xs'
                        : 'bg-white/12 hover:bg-white/22 text-white border border-white/15'
                    }`}
                  >
                    {preset.district}, {preset.state.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
