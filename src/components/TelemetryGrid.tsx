import {
  CloudRain,
  Droplets,
  Sprout,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { UIStrings } from '../data/translations';
import type { WeatherTelemetry } from '../types/krishi';
import { moistureToPercent } from '../utils/agronomy';

interface TelemetryGridProps {
  weather: WeatherTelemetry | null;
  loading: boolean;
  t: UIStrings;
}

export function TelemetryGrid({ weather, loading, t }: TelemetryGridProps) {
  if (loading && !weather) {
    return (
      <section
        aria-label="Loading live telemetry"
        className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-4 animate-pulse"
      >
        <div className="h-5 w-52 rounded bg-slate-200" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-2xl bg-slate-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-16 rounded-2xl bg-slate-100" />
          <div className="h-16 rounded-2xl bg-slate-100" />
        </div>
      </section>
    );
  }

  if (!weather) return null;

  const todayEt0 = weather.daily[0]?.et0 ?? 0;
  const topPct = moistureToPercent(weather.current.soilMoistureTop);
  const rootPct = moistureToPercent(weather.current.soilMoistureRoot);

  const tiles = [
    {
      label: t.tempLabel,
      value: `${weather.current.temperature.toFixed(1)}°C`,
      icon: Thermometer,
      bg: 'bg-amber-50/90 border-amber-200/70',
      iconColor: 'text-amber-700',
    },
    {
      label: t.humidityLabel,
      value: `${weather.current.humidity}%`,
      icon: Droplets,
      bg: 'bg-sky-50/90 border-sky-200/70',
      iconColor: 'text-sky-700',
    },
    {
      label: t.windLabel,
      value: `${weather.current.windSpeed.toFixed(1)} km/h`,
      icon: Wind,
      bg: 'bg-teal-50/90 border-teal-200/70',
      iconColor: 'text-teal-700',
    },
    {
      label: t.rainNowLabel,
      value: `${weather.current.precipitation.toFixed(1)} mm`,
      icon: CloudRain,
      bg: 'bg-indigo-50/80 border-indigo-200/70',
      iconColor: 'text-indigo-700',
    },
    {
      label: t.soilTempLabel,
      value: `${weather.current.soilTemperature.toFixed(1)}°C`,
      icon: Sprout,
      bg: 'bg-emerald-50/90 border-emerald-200/70',
      iconColor: 'text-emerald-700',
    },
    {
      label: t.et0Label,
      value: `${todayEt0.toFixed(1)} mm`,
      icon: Sun,
      bg: 'bg-orange-50/80 border-orange-200/70',
      iconColor: 'text-orange-700',
    },
  ];

  return (
    <section
      aria-label="Live weather and soil moisture telemetry"
      className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
            {t.telemetryTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">{t.telemetrySubtitle}</p>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {weather.source === 'open-meteo' ? 'Open-Meteo Live' : 'Cached Climate Baseline'}
        </span>
      </div>

      {/* 6 Color-Tinted Telemetry Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.label}
              className={`rounded-2xl border p-3.5 transition-transform duration-150 hover:-translate-y-0.5 ${tile.bg}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 truncate">{tile.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${tile.iconColor}`} aria-hidden="true" />
              </div>
              <div className="mt-2 font-display font-bold text-lg sm:text-xl text-slate-900 tabular-nums">
                {tile.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Soil Moisture Progress Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-slate-800">
              {t.topsoilMoisture}
            </span>
            <span className="font-display font-bold text-sm text-emerald-900 tabular-nums">
              {topPct}%{' '}
              <span className="text-xs font-normal text-slate-500">
                ({weather.current.soilMoistureTop.toFixed(2)} m³/m³)
              </span>
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={t.topsoilMoisture}
            aria-valuenow={topPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full rounded-full bg-emerald-950/10 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
              style={{ width: `${topPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#F4F7F2] border border-emerald-900/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-slate-800">
              {t.rootZoneMoisture}
            </span>
            <span className="font-display font-bold text-sm text-sky-900 tabular-nums">
              {rootPct}%{' '}
              <span className="text-xs font-normal text-slate-500">
                ({weather.current.soilMoistureRoot.toFixed(2)} m³/m³)
              </span>
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={t.rootZoneMoisture}
            aria-valuenow={rootPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full rounded-full bg-sky-950/10 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-600 transition-all duration-300"
              style={{ width: `${rootPct}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
