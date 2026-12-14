import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  CloudRainWind,
  Droplets,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import type { UIStrings } from '../data/translations';
import type { AdvisoryResponse, SuitabilityVerdict } from '../types/krishi';

interface AdvisoryCardsProps {
  advisory: AdvisoryResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  t: UIStrings;
}

function getVerdictStyle(verdict: SuitabilityVerdict) {
  switch (verdict) {
    case 'Suitable':
      return {
        badge: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
        icon: CheckCircle2,
      };
    case 'Moderate Risk':
      return {
        badge: 'bg-amber-100 text-amber-900 border border-amber-300',
        icon: AlertTriangle,
      };
    default:
      return {
        badge: 'bg-rose-100 text-rose-900 border border-rose-300',
        icon: ShieldAlert,
      };
  }
}

export function AdvisoryCards({
  advisory,
  loading,
  error,
  onRetry,
  t,
}: AdvisoryCardsProps) {
  return (
    <section aria-label="AI crop advisory recommendations" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900">
          {t.advisorySectionTitle}
        </h2>
        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-900/12 text-emerald-950 text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {loading ? t.generatingAdvisory : t.regenerateAdvisory}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-3xl bg-rose-50 border border-rose-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-display font-bold text-sm text-rose-950">
                Unable to load AI Advisory right now
              </div>
              <p className="text-xs sm:text-sm text-rose-800">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            Try Again
          </button>
        </div>
      )}

      {loading && !advisory ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {['border-t-emerald-500', 'border-t-amber-500', 'border-t-sky-500', 'border-t-rose-500'].map(
            (accent, idx) => (
              <div
                key={idx}
                className={`rounded-3xl bg-white border border-emerald-950/5 border-t-4 ${accent} p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] space-y-4 animate-pulse`}
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-44 rounded bg-slate-200" />
                  <div className="h-6 w-24 rounded-full bg-slate-200" />
                </div>
                <div className="space-y-2">
                  <div className="h-3.5 w-full rounded bg-slate-100" />
                  <div className="h-3.5 w-5/6 rounded bg-slate-100" />
                  <div className="h-3.5 w-2/3 rounded bg-slate-100" />
                </div>
                <div className="h-12 w-full rounded-2xl bg-slate-100" />
              </div>
            ),
          )}
        </div>
      ) : advisory ? (
        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-5 transition-opacity duration-200 ${
            loading ? 'opacity-65' : 'opacity-100'
          }`}
        >
          {/* Card 1: Crop Suitability Verdict (Emerald top accent) */}
          {(() => {
            const style = getVerdictStyle(advisory.suitability.verdict);
            const VerdictIcon = style.icon;
            return (
              <article className="rounded-3xl bg-white border border-emerald-950/5 border-t-4 border-t-emerald-500 p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] hover:-translate-y-0.5 transition-transform duration-200 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                      <Sprout className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
                      {t.cardSuitability}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${style.badge}`}
                    >
                      <VerdictIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      {advisory.suitability.verdict}
                    </span>
                  </div>

                  <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                    {advisory.suitability.reason}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/60 px-3.5 py-3">
                      <div className="text-[11px] font-semibold text-emerald-900/70">{t.idealPh}</div>
                      <div className="font-display font-bold text-sm sm:text-base text-emerald-950 tabular-nums mt-1">
                        {advisory.suitability.idealPh}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-amber-50/75 border border-amber-200/60 px-3.5 py-3">
                      <div className="text-[11px] font-semibold text-amber-900/70">{t.idealTemp}</div>
                      <div className="font-display font-bold text-sm sm:text-base text-amber-950 tabular-nums mt-1">
                        {advisory.suitability.idealTemp}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-sky-50/75 border border-sky-200/60 px-3.5 py-3">
                      <div className="text-[11px] font-semibold text-sky-900/70">{t.waterNeed}</div>
                      <div className="font-display font-bold text-sm text-sky-950 mt-1 leading-snug">
                        {advisory.suitability.waterNeed}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 px-4 py-3 text-xs text-slate-600 leading-relaxed">
                  Target ranges above reflect agronomic optimums matched against your live local
                  telemetry and active soil profile.
                </div>
              </article>
            );
          })()}

          {/* Card 2: Soil & Nutrient Plan (Amber top accent) */}
          <article className="rounded-3xl bg-white border border-emerald-950/5 border-t-4 border-t-amber-500 p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] hover:-translate-y-0.5 transition-transform duration-200 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                <FlaskConical className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
                {t.cardSoilNutrient}
              </h3>
              <span className="text-xs font-semibold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-full">
                {advisory.soilNutrientPlan.phStatus}
              </span>
            </div>

            <div className="space-y-2.5 text-sm text-slate-700">
              <div className="rounded-2xl bg-amber-50/60 border border-amber-200/60 p-3">
                <div className="text-xs font-bold text-amber-950">{t.phAmendmentLabel}</div>
                <p className="text-xs sm:text-sm text-slate-700 mt-0.5 leading-relaxed">
                  {advisory.soilNutrientPlan.amendmentAction}
                </p>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-800">{t.organicCarbonLabel}: </span>
                {advisory.soilNutrientPlan.organicCarbonGuidance}
              </p>

              <div className="space-y-1.5 pt-1">
                <div className="text-xs font-bold text-slate-800">{t.npkPlanLabel}</div>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                  {advisory.soilNutrientPlan.npkSplitPlan.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>

          {/* Card 3: 7-Day Irrigation & Spray Plan (Sky top accent) */}
          <article className="rounded-3xl bg-white border border-emerald-950/5 border-t-4 border-t-sky-500 p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] hover:-translate-y-0.5 transition-transform duration-200 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                <Droplets className="w-5 h-5 text-sky-700 shrink-0" aria-hidden="true" />
                {t.cardIrrigationSpray}
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                  advisory.irrigationSprayPlan.sprayStatus === 'Spray-Safe'
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : 'bg-rose-100 text-rose-900 border border-rose-300'
                }`}
              >
                {advisory.irrigationSprayPlan.sprayStatus === 'Spray-Safe' ? (
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <CloudRainWind className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {advisory.irrigationSprayPlan.sprayStatus}
              </span>
            </div>

            <div className="rounded-2xl bg-sky-50/70 border border-sky-200/70 p-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {advisory.irrigationSprayPlan.sprayReason}
            </div>

            <div className="space-y-2 text-xs sm:text-sm text-slate-700">
              <div>
                <div className="text-xs font-bold text-slate-800">{t.irrigationScheduleLabel}</div>
                <p className="mt-0.5 leading-relaxed">
                  {advisory.irrigationSprayPlan.irrigationSchedule}
                </p>
              </div>
              <p className="text-slate-600 leading-relaxed pt-1 border-t border-slate-100">
                {advisory.irrigationSprayPlan.weeklyWaterAdvice}
              </p>
            </div>
          </article>

          {/* Card 4: Pest & Disease Risk Watch (Rose top accent) */}
          <article className="rounded-3xl bg-white border border-emerald-950/5 border-t-4 border-t-rose-500 p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] hover:-translate-y-0.5 transition-transform duration-200 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                  <Bug className="w-5 h-5 text-rose-700 shrink-0" aria-hidden="true" />
                  {t.cardPestWatch}
                </h3>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                    advisory.pestDiseaseWatch.riskLevel === 'High'
                      ? 'bg-rose-100 text-rose-900 border border-rose-300'
                      : advisory.pestDiseaseWatch.riskLevel === 'Moderate'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  }`}
                >
                  {advisory.pestDiseaseWatch.riskLevel} Risk
                </span>
              </div>

              <div className="space-y-2">
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800 font-medium">
                  {advisory.pestDiseaseWatch.watchItems.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2">
                  <div className="text-xs font-bold text-slate-800 mb-1">
                    {t.preventiveStepsLabel}
                  </div>
                  <ul className="space-y-1 text-xs sm:text-sm text-slate-600">
                    {advisory.pestDiseaseWatch.preventiveSteps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span aria-hidden="true" className="text-emerald-700 font-bold">
                          •
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-rose-50/70 border border-rose-200/70 px-3.5 py-2.5 text-[11px] sm:text-xs text-rose-950 leading-relaxed">
              {advisory.pestDiseaseWatch.kvkDisclaimer}
            </div>
          </article>
        </div>
      ) : null}
    </section>
  );
}
