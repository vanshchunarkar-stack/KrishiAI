import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Globe,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { SOIL_TEXTURES } from '../data/cropAliases';
import type { UIStrings } from '../data/translations';
import type { NitrogenLevel, SoilOverride, SoilProfile } from '../types/krishi';
import { calculatePhGaugeMetrics } from '../utils/agronomy';

interface SoilProfileCardProps {
  soil: SoilProfile;
  loading?: boolean;
  onApplyOverride: (override: SoilOverride) => void;
  onResetOverride: () => void;
  t: UIStrings;
}

const NUTRIENT_OPTIONS: NitrogenLevel[] = ['Low', 'Medium', 'High'];

export function SoilProfileCard({
  soil,
  loading = false,
  onApplyOverride,
  onResetOverride,
  t,
}: SoilProfileCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [texture, setTexture] = useState(soil.texture);
  const [ph, setPh] = useState(soil.ph);
  const [nitrogen, setNitrogen] = useState<NitrogenLevel>(soil.nitrogen);
  const [phosphorus, setPhosphorus] = useState<NitrogenLevel>(soil.phosphorus);
  const [potassium, setPotassium] = useState<NitrogenLevel>(soil.potassium);
  const [organicCarbonPct, setOrganicCarbonPct] = useState(soil.organicCarbonPct);

  useEffect(() => {
    setTexture(soil.texture);
    setPh(soil.ph);
    setNitrogen(soil.nitrogen);
    setPhosphorus(soil.phosphorus);
    setPotassium(soil.potassium);
    setOrganicCarbonPct(soil.organicCarbonPct);
  }, [soil]);

  const phMetrics = calculatePhGaugeMetrics(soil.ph);
  const draftPhMetrics = calculatePhGaugeMetrics(ph);

  const isLiveSoilGrids =
    !soil.isCustomOverride &&
    (soil.source === 'soilgrids-exact' || soil.source === 'soilgrids-nearby');

  const hasComposition =
    typeof soil.clayPct === 'number' &&
    typeof soil.siltPct === 'number' &&
    typeof soil.sandPct === 'number';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onApplyOverride({
      texture,
      ph: Number.isFinite(ph) ? ph : soil.ph,
      nitrogen,
      phosphorus,
      potassium,
      organicCarbonPct: Number.isFinite(organicCarbonPct)
        ? organicCarbonPct
        : soil.organicCarbonPct,
    });
    setDrawerOpen(false);
  };

  return (
    <section
      aria-label="Location soil profile and pH gauge"
      className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-5"
    >
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
              {t.soilCardTitle}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                soil.isCustomOverride
                  ? 'bg-emerald-100 text-emerald-900'
                  : isLiveSoilGrids
                    ? 'bg-teal-50 text-teal-900 border border-teal-200/80'
                    : 'bg-amber-50 text-amber-900 border border-amber-200/80'
              }`}
            >
              {loading && !soil.isCustomOverride ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" aria-hidden="true" />
              ) : soil.isCustomOverride ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              ) : isLiveSoilGrids ? (
                <Globe className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              ) : (
                <FlaskConical className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              )}
              {soil.isCustomOverride
                ? t.soilCustomBadge
                : loading
                  ? 'Fetching ISRIC SoilGrids 250m...'
                  : soil.source === 'soilgrids-exact'
                    ? 'ISRIC SoilGrids 250m (0–15 cm)'
                    : soil.source === 'soilgrids-nearby'
                      ? 'ISRIC SoilGrids 250m (Nearby Farmland)'
                      : t.soilEstimatedBadge}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            {soil.regionLabel}
            {isLiveSoilGrids
              ? ' · Measured pH, OC, N & texture (P/K regional baseline until Soil Card override)'
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {soil.isCustomOverride && (
            <button
              type="button"
              onClick={onResetOverride}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              {t.resetSoilCard}
            </button>
          )}
          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F291E] hover:bg-[#1B4332] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            {t.editSoilCard}
          </button>
        </div>
      </div>

      {/* Key Soil Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 p-3.5">
          <div className="text-xs font-medium text-slate-500">{t.soilTexture}</div>
          <div className="mt-1 font-display font-bold text-sm sm:text-base text-slate-900 leading-snug">
            {soil.texture}
          </div>
          {hasComposition && !soil.isCustomOverride && (
            <div className="mt-1.5 text-[11px] font-medium text-slate-500 tabular-nums">
              Clay {soil.clayPct}% · Silt {soil.siltPct}% · Sand {soil.sandPct}%
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 p-3.5">
          <div className="text-xs font-medium text-slate-500">{t.soilPh}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display font-bold text-xl text-slate-900 tabular-nums">
              {phMetrics.clampedPh.toFixed(1)}
            </span>
            <span
              className={`text-xs font-semibold ${
                phMetrics.zone === 'Optimal'
                  ? 'text-emerald-700'
                  : phMetrics.zone === 'Acidic'
                    ? 'text-rose-700'
                    : 'text-indigo-700'
              }`}
            >
              {phMetrics.zone}
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 p-3.5">
          <div className="text-xs font-medium text-slate-500">{t.organicCarbon}</div>
          <div className="mt-1 font-display font-bold text-xl text-slate-900 tabular-nums">
            {soil.organicCarbonPct.toFixed(2)}%
          </div>
        </div>

        <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 p-3.5">
          <div className="text-xs font-medium text-slate-500">{t.npkBaseline}</div>
          <div className="mt-1 font-display font-bold text-sm sm:text-base text-slate-900">
            N: {soil.nitrogen} · P: {soil.phosphorus} · K: {soil.potassium}
          </div>
        </div>
      </div>

      {/* Visual Soil pH Spectrum Gauge */}
      <div className="rounded-2xl bg-[#F8FAF7] border border-slate-200/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-slate-800">
            Soil pH Spectrum Gauge
          </span>
          <span className="text-xs font-semibold text-slate-700 tabular-nums">
            Active pH: {phMetrics.clampedPh.toFixed(1)} ({phMetrics.zone})
          </span>
        </div>

        <div className="relative pt-5 pb-1">
          {/* Live sliding pH callout */}
          <div
            className="absolute top-0 -translate-x-1/2 transition-all duration-300"
            style={{ left: `${phMetrics.positionPct}%` }}
          >
            <span className="inline-block px-2 py-0.5 rounded-md bg-[#0F291E] text-white text-[11px] font-bold tabular-nums shadow-xs">
              {phMetrics.clampedPh.toFixed(1)}
            </span>
          </div>

          {/* Gradient Bar */}
          <div className="relative h-3.5 w-full rounded-full ph-spectrum-bar shadow-inner">
            {/* Optimal Zone bracket (6.5 to 7.5 => 40% to 60%) */}
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-[40%] w-[20%] border-x-2 border-white/80"
            />
            {/* Sliding Marker Dot */}
            <div
              data-testid="ph-gauge-marker"
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-[3px] border-[#0F291E] shadow-md transition-all duration-300"
              style={{ left: `${phMetrics.positionPct}%` }}
            />
          </div>

          {/* Spectrum Labels */}
          <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-slate-500 tabular-nums">
            <span>{t.phAcidic}</span>
            <span className="text-emerald-800 font-semibold">{t.phOptimal}</span>
            <span>{t.phAlkaline}</span>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">{phMetrics.amendmentSummary}</p>
      </div>

      {/* Collapsible Edit Soil Card Drawer */}
      {drawerOpen && (
        <form
          onSubmit={handleSubmit}
          aria-label="Edit Soil Health Card values"
          className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/15 p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="soil-texture-select"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.soilTexture}
              </label>
              <select
                id="soil-texture-select"
                value={texture}
                onChange={(e) => setTexture(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {SOIL_TEXTURES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                {!SOIL_TEXTURES.includes(texture) && <option value={texture}>{texture}</option>}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="soil-ph-input"
                  className="text-xs font-semibold text-slate-700"
                >
                  {t.soilPh} (4.5 – 9.5)
                </label>
                <span className="text-xs font-bold text-emerald-900 tabular-nums">
                  {ph.toFixed(1)} ({draftPhMetrics.zone})
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  id="soil-ph-input"
                  type="range"
                  min={4.5}
                  max={9.5}
                  step={0.1}
                  value={ph}
                  onChange={(e) => setPh(Number(e.target.value))}
                  className="flex-1 accent-emerald-700 cursor-pointer"
                />
                <input
                  type="number"
                  aria-label="Exact soil pH value"
                  min={4.5}
                  max={9.5}
                  step={0.1}
                  value={ph}
                  onChange={(e) => setPh(Number(e.target.value))}
                  className="w-20 min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="soil-oc-input"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.organicCarbon} (%)
              </label>
              <input
                id="soil-oc-input"
                type="number"
                min={0.1}
                max={3.5}
                step={0.01}
                value={organicCarbonPct}
                onChange={(e) => setOrganicCarbonPct(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="soil-nitrogen-select"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.nitrogenLabel}
              </label>
              <select
                id="soil-nitrogen-select"
                value={nitrogen}
                onChange={(e) => setNitrogen(e.target.value as NitrogenLevel)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {NUTRIENT_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="soil-phosphorus-select"
                className="block text-xs font-semibold text-slate-700"
              >
                Phosphorus (P) Level
              </label>
              <select
                id="soil-phosphorus-select"
                value={phosphorus}
                onChange={(e) => setPhosphorus(e.target.value as NitrogenLevel)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {NUTRIENT_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="soil-potassium-select"
                className="block text-xs font-semibold text-slate-700"
              >
                Potassium (K) Level
              </label>
              <select
                id="soil-potassium-select"
                value={potassium}
                onChange={(e) => setPotassium(e.target.value as NitrogenLevel)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {NUTRIENT_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {t.applySoilCard}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
