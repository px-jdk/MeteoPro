import { useMemo, useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Droplets } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import type { HourlyRow } from "@/hooks/useWeatherModels";
import type { ModelKey } from "@/lib/weatherModelsConfig";
import { WEATHER_MODELS } from "@/lib/weatherModelsConfig";
import { formatDayHour, formatNumber } from "@/lib/meteoFormat";

/* ─── Types ──────────────────────────────────────────────────── */

interface Props {
  hourly: HourlyRow[];
  nowIso: string;
  enabledModels: ModelKey[];
}

interface ChartRow {
  time: string;
  [key: string]: string | number | null;
}

/* ─── Constants ──────────────────────────────────────────────── */

const QUICK_HOURS = [3, 6, 12, 24, 48, 72] as const;

const AXIS_TICK_STYLE = {
  fill: "var(--muted-foreground)",
  fontSize: 11,
  fontFamily: "var(--font-mono)",
};

/* ─── Helpers ────────────────────────────────────────────────── */

/** Find index of the first row whose time >= nowIso */
function findNowIndex(hourly: HourlyRow[], nowIso: string): number {
  const nowMs = new Date(nowIso).getTime();
  const idx = hourly.findIndex((h) => new Date(h.time).getTime() >= nowMs);
  return idx === -1 ? 0 : idx;
}

/** Build chart-ready rows and per-model totals for a window */
function buildAccumulationData(
  hourly: HourlyRow[],
  nowIso: string,
  hours: number,
  enabledModels: ModelKey[],
) {
  const startIdx = findNowIndex(hourly, nowIso);
  const endIdx = Math.min(startIdx + hours, hourly.length);
  const window = hourly.slice(startIdx, endIdx);

  // Per-row flat data for charts
  const chartData: ChartRow[] = [];
  // Running cumulative per model
  const cumulative: Partial<Record<ModelKey, number>> = {};
  // Total per model
  const totals: Partial<Record<ModelKey, number>> = {};

  for (const model of enabledModels) {
    cumulative[model] = 0;
    totals[model] = 0;
  }

  for (const row of window) {
    const point: ChartRow = { time: row.time };

    for (const model of enabledModels) {
      const mp = row.models[model];
      const precip = mp?.precipitation ?? mp?.rain ?? 0;
      const val = precip != null ? Math.max(0, precip) : 0;

      point[`p_${model}`] = val;

      cumulative[model] = (cumulative[model] ?? 0) + val;
      point[`c_${model}`] = Math.round((cumulative[model] ?? 0) * 100) / 100;

      totals[model] = (totals[model] ?? 0) + val;
    }

    chartData.push(point);
  }

  return { chartData, totals };
}

/* ─── Custom Tooltip ─────────────────────────────────────────── */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- props z Recharts Tooltip
function PrecipTooltip({ active, payload, label, enabledModels, isCumulative }: any) {
  if (!active || !payload?.length || !label) return null;
  const row = payload[0]?.payload as ChartRow | undefined;
  if (!row) return null;

  return (
    <div className="glass rounded-lg p-3 text-xs font-mono shadow-xl border border-border/30">
      <div className="mb-2 border-b border-border/40 pb-1.5 font-semibold">
        {formatDayHour(label as string)}
      </div>
      <table className="w-full">
        <thead>
          <tr className="text-[10px] uppercase text-muted-foreground">
            <th className="text-left font-medium pb-1">Model</th>
            <th className="text-right font-medium pb-1">{isCumulative ? "Σ mm" : "mm/h"}</th>
          </tr>
        </thead>
        <tbody>
          {(enabledModels as ModelKey[]).map((k: ModelKey) => {
            const prefix = isCumulative ? "c_" : "p_";
            const val = row[`${prefix}${k}`] as number | null;
            return (
              <tr key={k}>
                <td className="pr-3 font-semibold" style={{ color: WEATHER_MODELS[k].color }}>
                  {WEATHER_MODELS[k].shortName}
                </td>
                <td className="text-right tabular-nums">
                  {formatNumber(val, isCumulative ? 1 : 1)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Component ──────────────────────────────────────────────── */

export function PrecipitationAnalysis({ hourly, nowIso, enabledModels }: Props) {
  const maxHours = Math.max(1, hourly.length - findNowIndex(hourly, nowIso));
  const [hours, setHours] = useState(() => Math.min(24, maxHours));

  const { chartData, totals } = useMemo(
    () => buildAccumulationData(hourly, nowIso, hours, enabledModels),
    [hourly, nowIso, hours, enabledModels],
  );

  const maxTotal = useMemo(() => {
    let mx = 0;
    for (const model of enabledModels) {
      mx = Math.max(mx, totals[model] ?? 0);
    }
    return mx;
  }, [totals, enabledModels]);

  if (!hourly.length) return null;

  /* ── Shared XAxis config ─────────────────── */
  const xAxisProps = {
    dataKey: "time" as const,
    tickFormatter: (v: string) => formatDayHour(v).replace(",", ""),
    tick: AXIS_TICK_STYLE,
    stroke: "var(--border)",
    minTickGap: 40,
  };

  return (
    <div className="glass rounded-2xl p-4 md:p-6 space-y-5">
      {/* ── Header ─────────────────────────────── */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15">
          <Droplets className="h-5 w-5 text-sky-400" />
        </div>
        <div>
          <h2 className="font-mono text-sm font-semibold uppercase tracking-widest text-foreground">
            Analýza srážek
          </h2>
          <p className="text-xs text-muted-foreground">
            Porovnání akumulovaných srážek mezi modely
          </p>
        </div>
      </div>

      {/* ── Interval Selector ──────────────────── */}
      <div className="glass rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs text-muted-foreground font-mono">
            Akumulace od teď na dalších{" "}
            <span className="text-foreground font-semibold">{hours}</span> hodin
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={maxHours}
              value={hours}
              onChange={(e) => {
                const v = Math.max(1, Math.min(maxHours, Number(e.target.value) || 1));
                setHours(v);
              }}
              className="h-8 w-16 rounded-lg border border-border/50 bg-background/50 px-2 text-center font-mono text-sm text-foreground outline-none focus:ring-1 focus:ring-sky-500/50"
            />
            <span className="text-xs text-muted-foreground">h</span>
          </div>
        </div>

        <Slider
          min={1}
          max={maxHours}
          step={1}
          value={[hours]}
          onValueChange={([v]) => setHours(v)}
          className="py-1"
        />

        <div className="flex flex-wrap gap-1.5">
          {QUICK_HOURS.filter((h) => h <= maxHours).map((h) => (
            <Button
              key={h}
              variant={hours === h ? "secondary" : "ghost"}
              size="sm"
              className="h-7 min-w-[3rem] px-2 font-mono text-[11px]"
              onClick={() => setHours(h)}
            >
              {h}h
            </Button>
          ))}
        </div>
      </div>

      {/* ── Accumulated Totals Cards ───────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:flex lg:flex-wrap gap-2.5">
        {enabledModels.map((model) => {
          const total = totals[model] ?? 0;
          const pct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
          // Intensity: more rain → more blue
          const intensity = Math.min(1, total / Math.max(maxTotal, 1));
          const bgOpacity = (0.05 + intensity * 0.15).toFixed(2);

          return (
            <div
              key={model}
              className="glass relative flex flex-col gap-1.5 overflow-hidden rounded-xl border border-border/30 p-3 transition-all duration-300 hover:scale-[1.02] lg:min-w-[130px] lg:flex-1"
              style={{
                background: `linear-gradient(135deg, oklch(0.55 0.15 230 / ${bgOpacity}), transparent 70%)`,
              }}
            >
              {/* Color indicator + name */}
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full ring-2 ring-white/10"
                  style={{ background: WEATHER_MODELS[model].color }}
                />
                <span
                  className="text-xs font-semibold font-mono"
                  style={{ color: WEATHER_MODELS[model].color }}
                >
                  {WEATHER_MODELS[model].shortName}
                </span>
              </div>

              {/* Large total */}
              <div className="font-mono text-2xl font-bold tabular-nums text-foreground">
                {formatNumber(total, 1)}
                <span className="ml-1 text-sm font-normal text-muted-foreground">mm</span>
              </div>

              {/* Relative bar */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${pct}%`,
                    background: WEATHER_MODELS[model].color,
                    opacity: 0.8,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Hourly Precipitation Chart ─────────── */}
      <div>
        <div className="mb-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Hodinové srážky (mm)
        </div>
        <div style={{ width: "100%", height: 200 }}>
          <ResponsiveContainer>
            <ComposedChart
              data={chartData}
              syncId="precip"
              margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                {enabledModels.map((model) => (
                  <linearGradient
                    key={model}
                    id={`precipGrad_${model}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={WEATHER_MODELS[model].color} stopOpacity={0.6} />
                    <stop offset="100%" stopColor={WEATHER_MODELS[model].color} stopOpacity={0.1} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid stroke="var(--border)" strokeOpacity={0.3} vertical={false} />
              <XAxis {...xAxisProps} />
              <YAxis
                tick={AXIS_TICK_STYLE}
                stroke="var(--border)"
                width={38}
                allowDecimals={false}
              />
              <Tooltip
                content={<PrecipTooltip enabledModels={enabledModels} isCumulative={false} />}
                cursor={{ fill: "var(--muted)", fillOpacity: 0.15 }}
              />
              {enabledModels.map((model) => (
                <Bar
                  key={model}
                  dataKey={`p_${model}`}
                  fill={`url(#precipGrad_${model})`}
                  stroke={WEATHER_MODELS[model].color}
                  strokeWidth={0.5}
                  isAnimationActive={false}
                  barSize={Math.max(2, Math.min(12, 120 / chartData.length))}
                  opacity={0.85}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Cumulative Sum Chart ───────────────── */}
      <div>
        <div className="mb-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Kumulativní srážky (mm)
        </div>
        <div style={{ width: "100%", height: 200 }}>
          <ResponsiveContainer>
            <ComposedChart
              data={chartData}
              syncId="precip"
              margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                {enabledModels.map((model) => (
                  <linearGradient key={model} id={`cumGrad_${model}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={WEATHER_MODELS[model].color} stopOpacity={0.25} />
                    <stop
                      offset="100%"
                      stopColor={WEATHER_MODELS[model].color}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid stroke="var(--border)" strokeOpacity={0.3} vertical={false} />
              <XAxis {...xAxisProps} />
              <YAxis tick={AXIS_TICK_STYLE} stroke="var(--border)" width={38} />
              <Tooltip
                content={<PrecipTooltip enabledModels={enabledModels} isCumulative={true} />}
                cursor={{
                  stroke: "var(--foreground)",
                  strokeOpacity: 0.2,
                }}
              />
              {enabledModels.map((model) => (
                <Area
                  key={`area_${model}`}
                  type="monotone"
                  dataKey={`c_${model}`}
                  fill={`url(#cumGrad_${model})`}
                  stroke="none"
                  isAnimationActive={false}
                  connectNulls
                />
              ))}
              {enabledModels.map((model) => (
                <Line
                  key={`line_${model}`}
                  type="monotone"
                  dataKey={`c_${model}`}
                  stroke={WEATHER_MODELS[model].color}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                  connectNulls
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Legend ──────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-muted-foreground">
        {enabledModels.map((model) => (
          <span key={model} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: WEATHER_MODELS[model].color }}
            />
            {WEATHER_MODELS[model].shortName}
          </span>
        ))}
      </div>
    </div>
  );
}
