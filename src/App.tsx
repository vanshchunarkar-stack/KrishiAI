import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { AdvisoryCards } from './components/AdvisoryCards';
import { CropSearchCard } from './components/CropSearchCard';
import { ForecastChart } from './components/ForecastChart';
import { Header } from './components/Header';
import { LocationHero } from './components/LocationHero';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ScanCropView } from './components/ScanCropView';
import { SoilProfileCard } from './components/SoilProfileCard';
import { TelemetryGrid } from './components/TelemetryGrid';
import { useAuth } from './context/AuthContext';
import { TRANSLATIONS } from './data/translations';
import { fetchLiveCropProfile } from './services/cropInternetService';
import { loadFarmerProfile, saveFarmerProfile } from './services/farmProfileService';
import { buildAdvisoryPayload, generateCropAdvisory } from './services/geminiService';
import {
  detectBrowserGps,
  getDefaultLocation,
  reverseGeocode,
} from './services/locationService';
import { fetchHyperlocalSoilProfile } from './services/soilService';
import { fetchWeatherTelemetry } from './services/weatherService';
import type {
  ActiveTab,
  AdvisoryResponse,
  CropStage,
  Language,
  LiveCropProfile,
  LocationInfo,
  SoilOverride,
  SoilProfile,
  WeatherTelemetry,
} from './types/krishi';
import { applySoilOverride, estimateRegionalSoilProfile } from './utils/agronomy';

export default function App() {
  const { user, authReady, authBusy, authError, clearAuthError, signIn, logOut } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('advisory');
  const [language, setLanguage] = useState<Language>('en');

  // Location & GPS state
  const [location, setLocation] = useState<LocationInfo>(() => getDefaultLocation());
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Crop & Stage state
  const [selectedCropQuery, setSelectedCropQuery] = useState('Cotton');
  const [cropProfile, setCropProfile] = useState<LiveCropProfile | null>(null);
  const [cropLoading, setCropLoading] = useState(true);
  const [growthStage, setGrowthStage] = useState<CropStage>('Vegetative');

  // Weather & Soil state
  const [weather, setWeather] = useState<WeatherTelemetry | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [soilBaseline, setSoilBaseline] = useState<SoilProfile>(() => {
    const def = getDefaultLocation();
    return estimateRegionalSoilProfile(def.lat, def.lon, def.state, def.district);
  });
  const [soilLoading, setSoilLoading] = useState(true);
  const [soilOverride, setSoilOverride] = useState<SoilOverride | null>(null);

  // AI Advisory state
  const [advisory, setAdvisory] = useState<AdvisoryResponse | null>(null);
  const [advisoryLoading, setAdvisoryLoading] = useState(true);
  const [advisoryError, setAdvisoryError] = useState<string | null>(null);
  const [advisoryNonce, setAdvisoryNonce] = useState(0);

  // Firestore Profile Sync refs (to avoid no-op writes & respect quota)
  const profileExistsRef = useRef(false);
  const profileHydratedUidRef = useRef<string | null>(null);
  const lastSavedSignatureRef = useRef<string>('');
  const advisoryAbortRef = useRef<AbortController | null>(null);

  const activeSoilProfile = soilOverride
    ? applySoilOverride(soilBaseline, soilOverride)
    : soilBaseline;

  const t = TRANSLATIONS[language];
  const userUid = user?.uid ?? null;

  // Hydrate saved farm profile from Firestore once auth is ready and user signs in
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      profileExistsRef.current = false;
      profileHydratedUidRef.current = null;
      lastSavedSignatureRef.current = '';
      return;
    }

    let cancelled = false;
    loadFarmerProfile(user)
      .then((saved) => {
        if (cancelled) return;
        profileHydratedUidRef.current = user.uid;
        if (saved) {
          profileExistsRef.current = true;
          setLanguage(saved.language);
          setSelectedCropQuery(saved.selectedCrop);
          setGrowthStage(saved.growthStage);
          setLocation({
            name: saved.locationName,
            villageOrCity: saved.locationDistrict,
            district: saved.locationDistrict,
            state: saved.locationState,
            country: 'India',
            lat: saved.locationLat,
            lon: saved.locationLon,
            source: 'search',
          });
          if (saved.hasSoilOverride) {
            setSoilOverride({
              texture: saved.soilTexture,
              ph: saved.soilPh,
              nitrogen: saved.soilNitrogen,
              organicCarbonPct: saved.soilOrganicCarbonPct,
            });
          } else {
            setSoilOverride(null);
          }
          lastSavedSignatureRef.current = JSON.stringify({
            language: saved.language,
            selectedCrop: saved.selectedCrop,
            growthStage: saved.growthStage,
            lat: saved.locationLat,
            lon: saved.locationLon,
            hasSoilOverride: saved.hasSoilOverride,
            soilPh: saved.soilPh,
            soilTexture: saved.soilTexture,
            soilNitrogen: saved.soilNitrogen,
            soilOrganicCarbonPct: saved.soilOrganicCarbonPct,
          });
        } else {
          profileExistsRef.current = false;
        }
      })
      .catch(() => {
        // Structured error already logged by handleFirestoreError
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, userUid, user]);

  // Debounced Firestore farm profile sync (>= 1.5s, skipping no-op writes)
  useEffect(() => {
    if (!authReady || !user || profileHydratedUidRef.current !== user.uid) return;

    const nextSig = JSON.stringify({
      language,
      selectedCrop: selectedCropQuery,
      growthStage,
      lat: location.lat,
      lon: location.lon,
      hasSoilOverride: activeSoilProfile.isCustomOverride,
      soilPh: activeSoilProfile.ph,
      soilTexture: activeSoilProfile.texture,
      soilNitrogen: activeSoilProfile.nitrogen,
      soilOrganicCarbonPct: activeSoilProfile.organicCarbonPct,
    });

    if (profileExistsRef.current && nextSig === lastSavedSignatureRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      saveFarmerProfile({
        user,
        language,
        selectedCrop: selectedCropQuery,
        growthStage,
        location,
        soil: activeSoilProfile,
        existsAlready: profileExistsRef.current,
      })
        .then(() => {
          profileExistsRef.current = true;
          lastSavedSignatureRef.current = nextSig;
        })
        .catch(() => {
          // Structured error already logged by handleFirestoreError
        });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    userUid,
    user,
    language,
    selectedCropQuery,
    growthStage,
    location,
    activeSoilProfile.isCustomOverride,
    activeSoilProfile.ph,
    activeSoilProfile.texture,
    activeSoilProfile.nitrogen,
    activeSoilProfile.organicCarbonPct,
  ]);

  // Fetch Live Weather & Live ISRIC SoilGrids Topsoil Profile when location changes
  useEffect(() => {
    const controller = new AbortController();
    setWeatherLoading(true);
    setSoilLoading(true);
    setSoilBaseline(
      estimateRegionalSoilProfile(location.lat, location.lon, location.state, location.district),
    );

    fetchWeatherTelemetry(location.lat, location.lon, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setWeather(data);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setWeatherLoading(false);
        }
      });

    fetchHyperlocalSoilProfile(
      location.lat,
      location.lon,
      location.state,
      location.district,
      controller.signal,
    )
      .then((liveSoil) => {
        if (!controller.signal.aborted) {
          setSoilBaseline(liveSoil);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSoilLoading(false);
        }
      });

    return () => controller.abort();
  }, [location]);

  // Fetch Live Internet Crop Profile (Wikipedia REST + fallback) when crop changes
  useEffect(() => {
    const controller = new AbortController();
    setCropLoading(true);

    fetchLiveCropProfile(selectedCropQuery, controller.signal)
      .then((profile) => {
        if (!controller.signal.aborted) {
          setCropProfile(profile);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCropLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedCropQuery]);

  // Trigger Gemini AI Advisory whenever live crop, stage, weather, soil, or language updates
  const lastFetchedAdvisoryKeyRef = useRef<string>('');
  const lastFetchedNonceRef = useRef<number>(0);

  const advisoryKey =
    cropProfile && weather
      ? JSON.stringify({
          crop: cropProfile.canonicalName,
          growthStage,
          language,
          lat: location.lat.toFixed(3),
          lon: location.lon.toFixed(3),
          texture: activeSoilProfile.texture,
          ph: activeSoilProfile.ph,
          nitrogen: activeSoilProfile.nitrogen,
          phosphorus: activeSoilProfile.phosphorus,
          potassium: activeSoilProfile.potassium,
          oc: activeSoilProfile.organicCarbonPct,
          override: activeSoilProfile.isCustomOverride,
        })
      : '';

  const fetchAdvisoryNow = useCallback(
    async (forceRefresh = false) => {
      if (!cropProfile || !weather) return;

      advisoryAbortRef.current?.abort();
      const controller = new AbortController();
      advisoryAbortRef.current = controller;

      setAdvisoryLoading(true);
      setAdvisoryError(null);

      try {
        const payload = buildAdvisoryPayload({
          cropProfile,
          growthStage,
          language,
          location,
          weather,
          soilProfile: activeSoilProfile,
        });
        const response = await generateCropAdvisory(
          forceRefresh ? { ...payload, forceRefresh: true } : payload,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setAdvisory(response);
          lastFetchedAdvisoryKeyRef.current = advisoryKey;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setAdvisoryError(
          err instanceof Error ? err.message : 'Unable to generate crop advisory right now.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setAdvisoryLoading(false);
        }
      }
    },
    [
      advisoryKey,
      cropProfile,
      growthStage,
      language,
      location,
      weather,
      activeSoilProfile.texture,
      activeSoilProfile.ph,
      activeSoilProfile.nitrogen,
      activeSoilProfile.phosphorus,
      activeSoilProfile.potassium,
      activeSoilProfile.organicCarbonPct,
      activeSoilProfile.isCustomOverride,
    ],
  );

  useEffect(() => {
    if (activeTab !== 'advisory') {
      advisoryAbortRef.current?.abort();
      return;
    }
    if (!cropProfile || !weather || !advisoryKey || (soilLoading && !soilOverride)) return;

    const isManualRetry = advisoryNonce !== lastFetchedNonceRef.current;
    if (!isManualRetry && lastFetchedAdvisoryKeyRef.current === advisoryKey && advisory) {
      return;
    }

    const timer = window.setTimeout(() => {
      lastFetchedNonceRef.current = advisoryNonce;
      fetchAdvisoryNow(isManualRetry);
    }, 350);
    return () => {
      window.clearTimeout(timer);
      advisoryAbortRef.current?.abort();
    };
  }, [
    activeTab,
    advisoryKey,
    advisory,
    fetchAdvisoryNow,
    advisoryNonce,
    cropProfile,
    weather,
    soilLoading,
    soilOverride,
  ]);

  const handleDetectGps = async () => {
    setGpsLoading(true);
    setGpsError(null);
    try {
      const coords = await detectBrowserGps();
      const resolvedLoc = await reverseGeocode(coords.lat, coords.lon);
      setLocation(resolvedLoc);
      setSoilOverride(null);
    } catch (err) {
      setGpsError(
        err instanceof Error
          ? err.message
          : 'GPS detection failed. Please select a district or search manually.',
      );
    } finally {
      setGpsLoading(false);
    }
  };

  const handleSelectLocation = (nextLoc: LocationInfo) => {
    setGpsError(null);
    setLocation(nextLoc);
    setSoilOverride(null);
  };

  const handleApplySoilOverride = (override: SoilOverride) => {
    setSoilOverride(override);
  };

  const handleResetSoilOverride = () => {
    setSoilOverride(null);
  };

  const isLiveTelemetry = weather?.source === 'open-meteo';

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        language={language}
        onLanguageChange={setLanguage}
        isLiveTelemetry={isLiveTelemetry}
        user={user}
        authReady={authReady}
        authBusy={authBusy}
        onSignIn={signIn}
        onSignOut={logOut}
        t={t}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-12">
        {authError && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-950 shadow-xs"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>{authError}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss sign-in notice"
              onClick={clearAuthError}
              className="p-1.5 rounded-lg text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeTab === 'advisory' ? (
          <div className="space-y-6">
            <LocationHero
              location={location}
              gpsLoading={gpsLoading}
              gpsError={gpsError}
              onDetectGps={handleDetectGps}
              onSelectLocation={handleSelectLocation}
              t={t}
            />

            <CropSearchCard
              selectedCrop={selectedCropQuery}
              cropProfile={cropProfile}
              cropLoading={cropLoading}
              growthStage={growthStage}
              onSelectCrop={setSelectedCropQuery}
              onSelectStage={setGrowthStage}
              t={t}
            />

            <TelemetryGrid weather={weather} loading={weatherLoading} t={t} />

            <SoilProfileCard
              soil={activeSoilProfile}
              loading={soilLoading}
              onApplyOverride={handleApplySoilOverride}
              onResetOverride={handleResetSoilOverride}
              t={t}
            />

            <AdvisoryCards
              advisory={advisory}
              loading={advisoryLoading}
              error={advisoryError}
              onRetry={() => setAdvisoryNonce((n) => n + 1)}
              t={t}
            />

            {weather && <ForecastChart daily={weather.daily} t={t} />}
          </div>
        ) : (
          <ScanCropView
            language={language}
            user={user}
            authReady={authReady}
            onSignIn={signIn}
            t={t}
          />
        )}
      </main>

      <MobileBottomNav activeTab={activeTab} onTabChange={setActiveTab} t={t} />
    </div>
  );
}
