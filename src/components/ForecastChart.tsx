import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { UIStrings } from '../data/translations';
import type { DailyForecast } from '../types/krishi';

interface ForecastChartProps {
  daily: DailyForecast[];
  t: UIStrings;
}

export function ForecastChart({ daily, t }: ForecastChartProps) {
  if (!daily || daily.length === 0) return null;

  return (
    <section
      aria-label="7-day temperature and rain probability forecast"
      className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,41,30,0.06)] border border-emerald-950/5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900">
            {t.forecastChartTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">{t.forecastChartSubtitle}</p>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-sky-400/80" aria-hidden="true" />
            {t.rainProbSeries}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1 rounded-full bg-amber-600" aria-hidden="true" />
            {t.maxTempSeries}
          </span>
        </div>
      </div>

      <div className="h-[260px] sm:h-[280px] w-full" data-testid="forecast-combo-chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={daily} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="dayLabel"
              tick={{ fontSize: 12, fill: '#475569', fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="temp"
              orientation="left"
              tick={{ fontSize: 12, fill: '#B45309' }}
              axisLine={false}
              tickLine={false}
              unit="°"
              domain={['dataMin - 4', 'dataMax + 3']}
            />
            <YAxis
              yAxisId="rain"
              orientation="right"
              tick={{ fontSize: 12, fill: '#0284C7' }}
              axisLine={false}
              tickLine={false}
              unit="%"
              domain={[0, 100]}
            />
            <Tooltip
              contentStyle={{
                borderRadius: '16px',
                border: '1px solid rgba(15, 41, 30, 0.12)',
                boxShadow: '0 10px 25px rgba(15, 41, 30, 0.10)',
                fontSize: '12px',
              }}
              formatter={(value, name) => {
                if (name === 'tempMax') return [`${value}°C`, t.maxTempSeries];
                if (name === 'precipitationProbMax') return [`${value}%`, t.rainProbSeries];
                return [String(value), String(name)];
              }}
            />
            <Bar
              yAxisId="rain"
              dataKey="precipitationProbMax"
              name="precipitationProbMax"
              fill="#38BDF8"
              fillOpacity={0.65}
              radius={[8, 8, 0, 0]}
              barSize={26}
            />
            <Line
              yAxisId="temp"
              type="monotone"
              dataKey="tempMax"
              name="tempMax"
              stroke="#D97706"
              strokeWidth={3}
              dot={{ r: 4.5, fill: '#D97706', strokeWidth: 2, stroke: '#FFFFFF' }}
              activeDot={{ r: 6 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Compact 7-day numeric strip */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 pt-2 border-t border-slate-100">
        {daily.map((day) => (
          <div
            key={day.date}
            className="rounded-xl bg-[#F4F7F2] px-1.5 py-2 text-center space-y-0.5"
          >
            <div className="text-[11px] font-semibold text-slate-600 truncate">{day.dayLabel}</div>
            <div className="font-display font-bold text-xs sm:text-sm text-slate-900 tabular-nums">
              {Math.round(day.tempMax)}°
            </div>
            <div className="text-[10px] sm:text-[11px] font-medium text-sky-700 tabular-nums">
              {day.precipitationProbMax}%
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
