import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Sprout,
  X,
} from 'lucide-react';
import { CROP_STAGE_LIST, QUICK_CROP_CHIPS } from '../data/cropAliases';
import type { UIStrings } from '../data/translations';
import type { CropStage, CropSuggestion, LiveCropProfile } from '../types/krishi';
import { searchCropSuggestions } from '../services/cropInternetService';

interface CropSearchCardProps {
  selectedCrop: string;
  cropProfile: LiveCropProfile | null;
  cropLoading: boolean;
  growthStage: CropStage;
  onSelectCrop: (cropQuery: string) => void;
  onSelectStage: (stage: CropStage) => void;
  t: UIStrings;
}

export function CropSearchCard({
  selectedCrop,
  cropProfile,
  cropLoading,
  growthStage,
  onSelectCrop,
  onSelectStage,
  t,
}: CropSearchCardProps) {
  const [inputValue, setInputValue] = useState(selectedCrop);
  const [suggestions, setSuggestions] = useState<CropSuggestion[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [searchingList, setSearchingList] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputValue(selectedCrop);
  }, [selectedCrop]);

  useEffect(() => {
    setThumbFailed(false);
  }, [cropProfile?.thumbnailUrl]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  // Debounced live Wikipedia botanical search + regional alias autocomplete
  useEffect(() => {
    const query = inputValue.trim();
    if (!showDropdown || query.length < 2) {
      setSuggestions([]);
      setHighlightedIdx(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingList(true);
      try {
        const items = await searchCropSuggestions(query, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(items);
          setHighlightedIdx(-1);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchingList(false);
        }
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [inputValue, showDropdown]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (showDropdown && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
      handlePickSuggestion(suggestions[highlightedIdx].canonicalName);
      return;
    }
    const cleaned = inputValue.trim();
    if (!cleaned) return;
    setShowDropdown(false);
    setHighlightedIdx(-1);
    onSelectCrop(cleaned);
  };

  const handlePickSuggestion = (query: string) => {
    setInputValue(query);
    setShowDropdown(false);
    setHighlightedIdx(-1);
    onSelectCrop(query);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || suggestions.length === 0) {
      if (e.key === 'Escape') setShowDropdown(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowDropdown(false);
      setHighlightedIdx(-1);
    }
  };

  return (
    <section
      aria-label="Crop selection and live crop profile"
      className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Search Bar + Autocomplete */}
        <div className="lg:col-span-7 space-y-3" ref={containerRef}>
          <label
            htmlFor="crop-search-input"
            className="block font-display font-bold text-base sm:text-lg text-slate-900"
          >
            {t.cropSearchTitle}
          </label>

          <form onSubmit={handleSubmit} className="relative">
            <Search
              className="w-4.5 h-4.5 text-emerald-700 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="crop-search-input"
              type="text"
              autoComplete="off"
              value={inputValue}
              onFocus={() => setShowDropdown(true)}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                setInputValue(e.target.value);
                setShowDropdown(true);
              }}
              placeholder={t.cropSearchPlaceholder}
              className="w-full min-h-[48px] pl-11 pr-32 py-3 rounded-2xl bg-[#F4F7F2] border border-emerald-900/12 text-slate-900 placeholder:text-slate-400 text-sm sm:text-base font-medium focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600 transition-all"
            />
            {inputValue.length > 0 && (
              <button
                type="button"
                aria-label="Clear crop search"
                onClick={() => {
                  setInputValue('');
                  setSuggestions([]);
                  setShowDropdown(true);
                  inputRef.current?.focus();
                }}
                className="absolute right-[86px] top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[38px] px-4 rounded-xl bg-[#0F291E] hover:bg-[#1B4332] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {t.searchButton}
            </button>

            {showDropdown && (suggestions.length > 0 || searchingList) && (
              <div
                role="listbox"
                aria-label="Live crop suggestions"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl bg-white border border-emerald-950/10 shadow-xl overflow-hidden divide-y divide-slate-100"
              >
                {searchingList && suggestions.length === 0 && (
                  <div className="px-4 py-3 flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" aria-hidden="true" />
                    <span>Searching live crop encyclopedia...</span>
                  </div>
                )}
                {suggestions.map((item, idx) => {
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={`${item.source}-${item.title}`}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handlePickSuggestion(item.canonicalName)}
                      className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        isHighlighted ? 'bg-emerald-50' : 'hover:bg-emerald-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {item.title}
                          {item.localAlias ? (
                            <span className="ml-2 text-xs font-normal text-emerald-700">
                              ({item.localAlias})
                            </span>
                          ) : null}
                        </div>
                        {item.description && (
                          <div className="text-xs text-slate-500 truncate">{item.description}</div>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-slate-400 shrink-0">
                        {item.source === 'alias' ? 'Crop Match' : 'Botanical Wiki'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </form>

          {/* Quick-Pick Crop Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-xs font-medium text-slate-500 mr-1">{t.popularCrops}:</span>
            {QUICK_CROP_CHIPS.map((chip) => {
              const active =
                cropProfile?.canonicalName.toLowerCase() === chip.query.toLowerCase();
              return (
                <button
                  key={chip.query}
                  type="button"
                  onClick={() => handlePickSuggestion(chip.query)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-800 text-white shadow-xs'
                      : 'bg-[#F4F7F2] text-slate-700 hover:bg-emerald-100/70 hover:text-emerald-950'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Current Crop Stage Selector */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="font-display font-bold text-sm sm:text-base text-slate-900">
            {t.cropStageLabel}
          </div>
          <div
            role="radiogroup"
            aria-label={t.cropStageLabel}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2"
          >
            {CROP_STAGE_LIST.map((stage) => {
              const selected = growthStage === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectStage(stage)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer border ${
                    selected
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-950 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-400 hover:text-slate-900'
                  }`}
                >
                  <span className="block truncate">{t.stageLabels[stage]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Internet Crop Profile Spotlight Strip */}
      <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 p-4">
        {cropLoading && !cropProfile ? (
          <div className="flex items-center gap-4 animate-pulse">
            <div className="w-16 h-16 rounded-2xl bg-emerald-900/10 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 rounded bg-emerald-900/10" />
              <div className="h-3 w-full rounded bg-emerald-900/10" />
              <div className="h-3 w-2/3 rounded bg-emerald-900/10" />
            </div>
          </div>
        ) : cropProfile ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {cropProfile.thumbnailUrl && !thumbFailed ? (
              <img
                src={cropProfile.thumbnailUrl}
                alt={`${cropProfile.title} botanical specimen`}
                referrerPolicy="no-referrer"
                onError={() => setThumbFailed(true)}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 border border-emerald-950/10 bg-white"
              />
            ) : (
              <div
                aria-hidden="true"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-emerald-100 to-emerald-200/80 border border-emerald-900/10 flex items-center justify-center shrink-0"
              >
                <Sprout className="w-8 h-8 text-emerald-800" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
                  {cropProfile.title}
                </h2>
                {cropProfile.localAlias && (
                  <span className="text-xs font-medium text-emerald-800">
                    {cropProfile.localAlias} → {cropProfile.canonicalName}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                  <Globe className="w-3 h-3" aria-hidden="true" />
                  {t.liveCropBadge}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {cropProfile.summary}
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-0.5">
                <span>{cropProfile.category}</span>
                {cropProfile.pageUrl && (
                  <>
                    <span aria-hidden="true">·</span>
                    <a
                      href={cropProfile.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-950 underline-offset-2 hover:underline"
                    >
                      {t.readMoreReference}
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
