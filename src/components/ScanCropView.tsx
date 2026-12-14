import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Camera,
  CheckCircle2,
  Clock,
  HelpCircle,
  Leaf,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { SYMPTOM_TAGS } from '../data/cropAliases';
import { SAMPLE_SCAN_CASES } from '../data/sampleScans';
import type { UIStrings } from '../data/translations';
import {
  deleteFarmerScan,
  listFarmerScans,
  saveFarmerScan,
  type SavedCropScan,
} from '../services/farmProfileService';
import { analyzeCropLeafImage } from '../services/geminiService';
import type { Language, SampleScanCase, ScanCropResult, SymptomTag } from '../types/krishi';
import { loadAndNormalizeImageUrl, normalizeBlobForCropScan } from '../utils/imageCompress';

interface ScanCropViewProps {
  language: Language;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  t: UIStrings;
}

export function ScanCropView({
  language,
  user,
  authReady,
  onSignIn,
  t,
}: ScanCropViewProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [cropHint, setCropHint] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<SymptomTag[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanCropResult | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  // Saved scan history state for signed-in Google users
  const [savedScans, setSavedScans] = useState<SavedCropScan[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [savingScan, setSavingScan] = useState(false);
  const [savedCurrentScan, setSavedCurrentScan] = useState(false);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !user) {
      setSavedScans([]);
      return;
    }

    let cancelled = false;
    setLoadingHistory(true);
    listFarmerScans(user)
      .then((items) => {
        if (!cancelled) setSavedScans(items);
      })
      .catch(() => {
        // Error already logged by handleFirestoreError
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, user]);

  const toggleSymptom = (tag: SymptomTag) => {
    setSelectedSymptoms((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type && !file.type.startsWith('image/')) {
      setError('Please upload a JPG, PNG, or WebP photograph of the leaf or stem.');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError('Image is larger than 20 MB. Please capture or choose a smaller photo.');
      return;
    }

    setError(null);
    setResult(null);
    setSavedCurrentScan(false);
    setActiveSampleId(null);

    try {
      const normalized = await normalizeBlobForCropScan(file);
      setPreviewUrl(normalized.dataUrl);
      setImageBase64(normalized.base64);
      setMimeType(normalized.mimeType);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not prepare this image. Please upload a JPG, PNG, or WebP photo.',
      );
    }
  };

  const runDiagnosis = async (params?: {
    base64: string;
    mime: string;
    hint: string;
    symptoms: SymptomTag[];
  }) => {
    const b64 = params?.base64 ?? imageBase64;
    const mime = params?.mime ?? mimeType;
    const hint = params?.hint ?? cropHint;
    const symptoms = params?.symptoms ?? selectedSymptoms;

    if (!b64) {
      setError('Please capture, upload, or pick a sample leaf photo first.');
      return;
    }

    setAnalyzing(true);
    setError(null);
    setSavedCurrentScan(false);
    try {
      const diagnosis = await analyzeCropLeafImage({
        imageBase64: b64,
        mimeType: mime,
        cropHint: hint.trim() || undefined,
        symptoms,
        language,
      });
      setResult(diagnosis);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete visual diagnosis right now.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSampleCaseClick = async (sample: SampleScanCase) => {
    setError(null);
    setResult(null);
    setSavedCurrentScan(false);
    setActiveSampleId(sample.id);
    setPreviewUrl(sample.imageUrl);
    setCropHint(sample.crop);
    setSelectedSymptoms(sample.defaultSymptoms);

    try {
      setAnalyzing(true);
      const { base64, mimeType: detectedMime } = await loadAndNormalizeImageUrl(sample.imageUrl);
      setImageBase64(base64);
      setMimeType(detectedMime);
      await runDiagnosis({
        base64,
        mime: detectedMime,
        hint: sample.crop,
        symptoms: sample.defaultSymptoms,
      });
    } catch (err) {
      setAnalyzing(false);
      setError(err instanceof Error ? err.message : 'Failed to load sample specimen.');
    }
  };

  const handleSaveScan = async () => {
    if (!user || !result || savingScan || savedCurrentScan) return;
    setSavingScan(true);
    try {
      const saved = await saveFarmerScan(user, result);
      if (saved) {
        setSavedScans((prev) => [saved, ...prev].slice(0, 10));
        setSavedCurrentScan(true);
      }
    } catch {
      setError('Could not save this scan to your farm history right now.');
    } finally {
      setSavingScan(false);
    }
  };

  const handleDeleteSavedScan = async (scanId: string) => {
    if (!user) return;
    try {
      await deleteFarmerScan(user, scanId);
      setSavedScans((prev) => prev.filter((item) => item.id !== scanId));
    } catch {
      setError('Unable to delete saved scan right now.');
    }
  };

  const handleReset = () => {
    setPreviewUrl(null);
    setImageBase64(null);
    setResult(null);
    setSavedCurrentScan(false);
    setError(null);
    setActiveSampleId(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Compact Dark Botanical Intro Strip */}
      <section className="botanical-hero-mesh rounded-3xl p-5 sm:p-7 text-white shadow-[0_14px_38px_rgba(15,41,30,0.16)]">
        <div className="max-w-2xl space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
            {t.scanTitle}
          </h1>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
            {t.scanSubtitle}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Capture/Upload, Symptoms & 3 Instant Sample Cases */}
        <section className="lg:col-span-6 space-y-5">
          <div className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-5">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Capture leaf photo with camera"
            />
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload leaf photo from device"
            />

            {previewUrl ? (
              <div className="relative rounded-2xl overflow-hidden border border-emerald-900/15 bg-slate-950">
                <img
                  src={previewUrl}
                  alt="Selected crop leaf specimen"
                  referrerPolicy="no-referrer"
                  className="w-full h-60 sm:h-68 object-cover"
                />
                <button
                  type="button"
                  onClick={handleReset}
                  className="absolute top-3 right-3 min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-white text-xs font-semibold backdrop-blur-sm transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.tryAnotherPhoto}
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-emerald-800/25 bg-[#F4F7F2] p-6 sm:p-8 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <Camera className="w-7 h-7" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <div className="font-display font-bold text-base text-slate-900">
                    Capture or Upload Leaf / Stem Photo
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Hold camera 15–25 cm away in natural daylight for sharpest pathology detection.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#0F291E] hover:bg-[#1B4332] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    {t.takePhoto}
                  </button>
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-emerald-50 border border-emerald-900/15 text-emerald-950 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    {t.uploadPhoto}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="scan-crop-hint"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.optionalCropLabel}
              </label>
              <input
                id="scan-crop-hint"
                type="text"
                value={cropHint}
                onChange={(e) => setCropHint(e.target.value)}
                placeholder={t.optionalCropPlaceholder}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#F4F7F2] border border-emerald-900/12 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">{t.symptomChipsLabel}</div>
              <div className="flex flex-wrap gap-2">
                {SYMPTOM_TAGS.map((tag) => {
                  const active = selectedSymptoms.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSymptom(tag)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-800 border-emerald-800 text-white shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-500'
                      }`}
                    >
                      {t.symptomLabels[tag]}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={analyzing || !imageBase64}
              onClick={() => runDiagnosis()}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-display font-bold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4.5 h-4.5 animate-spin" aria-hidden="true" />
                  {t.analyzingCrop}
                </>
              ) : (
                <>
                  <Sparkles className="w-4.5 h-4.5" aria-hidden="true" />
                  {t.analyzeCropCta}
                </>
              )}
            </button>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-900"
              >
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* 3 Instant Field Sample Cases */}
          <div className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-3.5">
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-slate-900">
                {t.instantSamplesTitle}
              </h2>
              <p className="text-xs text-slate-500">{t.instantSamplesHint}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SAMPLE_SCAN_CASES.map((sample) => {
                const isSelected = activeSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={analyzing}
                    onClick={() => handleSampleCaseClick(sample)}
                    className={`group text-left rounded-2xl overflow-hidden border transition-all duration-150 hover:-translate-y-0.5 cursor-pointer disabled:opacity-60 ${
                      isSelected
                        ? 'border-emerald-600 ring-2 ring-emerald-600/20 bg-emerald-50/40'
                        : 'border-slate-200 hover:border-emerald-400 bg-white'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-emerald-950/5">
                      <img
                        src={sample.imageUrl}
                        alt={sample.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3 space-y-0.5">
                      <div className="font-display font-bold text-xs sm:text-sm text-slate-900">
                        {sample.title}
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">{sample.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column: Diagnosis Result Card + Saved Scan History */}
        <section className="lg:col-span-6 space-y-5">
          {analyzing ? (
            <div className="rounded-3xl bg-white overflow-hidden shadow-[0_8px_30px_rgba(15,41,30,0.08)] border border-emerald-950/5">
              <div className="botanical-hero-mesh p-5 sm:p-6 text-white flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-300" aria-hidden="true" />
                <div>
                  <div className="font-display font-bold text-base">{t.analyzingCrop}</div>
                  <div className="text-xs text-emerald-100/80">
                    Inspecting leaf lesions, discoloration & pest patterns
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-4 animate-pulse">
                <div className="h-4 w-1/2 rounded bg-slate-200" />
                <div className="h-20 w-full rounded-2xl bg-slate-100" />
                <div className="h-24 w-full rounded-2xl bg-slate-100" />
                <div className="h-16 w-full rounded-2xl bg-slate-100" />
              </div>
            </div>
          ) : result ? (
            <article
              aria-label="Crop scan diagnosis report"
              className="rounded-3xl bg-white overflow-hidden shadow-[0_12px_34px_rgba(15,41,30,0.09)] border border-emerald-950/8"
            >
              {/* Dark Forest Header Bar */}
              <div className="botanical-hero-mesh p-5 sm:p-6 text-white space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-emerald-200/90">
                    {t.diagnosisHeader} · {result.cropName}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tabular-nums ${
                      result.confidence === 'High'
                        ? 'bg-emerald-400 text-emerald-950'
                        : result.confidence === 'Medium'
                          ? 'bg-amber-300 text-amber-950'
                          : 'bg-rose-300 text-rose-950'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {result.confidence} ({result.confidencePercent}%)
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-white">
                    {result.diagnosis}
                  </h2>
                  {user && (
                    <button
                      type="button"
                      disabled={savingScan || savedCurrentScan}
                      onClick={handleSaveScan}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold transition-colors disabled:opacity-80 cursor-pointer whitespace-nowrap"
                    >
                      {savedCurrentScan ? (
                        <BookmarkCheck className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                      ) : savingScan ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                      )}
                      {savedCurrentScan ? t.scanSaved : t.saveScanCta}
                    </button>
                  )}
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="space-y-2">
                  <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Leaf className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    {t.visibleSymptomsTitle}
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700">
                    {result.visibleSymptoms.map((sym, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{sym}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200/70 p-4 space-y-2">
                  <h3 className="font-display font-bold text-sm text-emerald-950">
                    {t.organicActionTitle}
                  </h3>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-emerald-950/90">
                    {result.organicAction.map((action, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span aria-hidden="true" className="font-bold text-emerald-700">
                          •
                        </span>
                        <span>{action}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl bg-amber-50/70 border border-amber-200/70 p-4 space-y-2">
                  <h3 className="font-display font-bold text-sm text-amber-950 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-700" aria-hidden="true" />
                    {t.chemicalGuidanceTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                    {result.chemicalGuidance}
                  </p>
                  <p className="text-[11px] sm:text-xs text-amber-950/85 pt-2 border-t border-amber-200/70 leading-relaxed">
                    {result.kvkDisclaimer}
                  </p>
                </div>

                {result.followUpQuestions && result.followUpQuestions.length > 0 && (
                  <div className="rounded-2xl bg-sky-50/70 border border-sky-200/70 p-4 space-y-2">
                    <h3 className="font-display font-bold text-sm text-sky-950 flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-sky-700" aria-hidden="true" />
                      {t.followUpTitle}
                    </h3>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-sky-950/90">
                      {result.followUpQuestions.slice(0, 2).map((q, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-bold text-sky-700">{idx + 1}.</span>
                          <span>{q}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          ) : (
            <div className="rounded-3xl bg-white p-8 sm:p-10 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EAF4EC] text-emerald-800 flex items-center justify-center">
                <Leaf className="w-7 h-7" aria-hidden="true" />
              </div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                Ready for Leaf & Stem Inspection
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                Upload a leaf photo or tap one of the 3 instant field sample cases on the left to
                view a structured crop pathology report with organic and KVK-verified guidance.
              </p>
            </div>
          )}

          {/* Saved Scan History Card (Signed-in Google Users) or Sign-In Prompt */}
          {user ? (
            <div className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  {t.savedScansTitle}
                </h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {savedScans.length} saved
                </span>
              </div>

              {loadingHistory ? (
                <div className="h-14 rounded-2xl bg-slate-100 animate-pulse" />
              ) : savedScans.length === 0 ? (
                <p className="text-xs sm:text-sm text-slate-500">
                  Run a diagnosis above and tap &ldquo;{t.saveScanCta}&rdquo; to build your field
                  log.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {savedScans.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {item.cropName} · {item.diagnosis}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {item.confidence} ({item.confidencePercent}%) ·{' '}
                          {new Date(item.createdAtIso).toLocaleDateString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete saved scan ${item.diagnosis}`}
                        onClick={() => handleDeleteSavedScan(item.id)}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {t.signInToSaveScans}
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F291E] hover:bg-[#1B4332] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.signInGoogle} with Google
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
