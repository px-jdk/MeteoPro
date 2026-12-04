import { useMemo, useRef, useEffect, useState } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ReferenceLine,
  ReferenceArea,
  Tooltip,
} from "recharts";
import type { HourlyRow, ModelKey } from "@/hooks/useWeatherModels";
import { WEATHER_MODELS } from "@/lib/weatherModelsConfig";
import { getWeatherMeta } from "@/lib/weatherCodes";
import { formatHour, formatNumber, tempColor } from "@/lib/meteoFormat";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const CELL_W = 56;
const AREA_H = 110;
const BAR_H = 76;
const CHART_MARGIN = { top: 8, right: 0, left: 0, bottom: 0 };

interface Props {
  hourly: HourlyRow[];
  nowIso: string;
  activeModel: ModelKey;
  onModelChange: (m: ModelKey) => void;
  enabledModels: ModelKey[];
}

type Row = {
  time: string;
  t: number | null;
  rain: number | null;
  snow: number | null;
  precipTotal: number | null;
  wind: number | null;
  windDir: number | null;
  code: number | null;
};

export function ForecastStrip({
  hourly,
  nowIso,
  activeModel,
  onModelChange,
  enabledModels,
}: Props) {
  // Take max 48 hours for the strip
  const limitedHourly = useMemo(() => hourly.slice(0, 48), [hourly]);

  const data = useMemo<Row[]>(
    () =>
      limitedHourly.map((h) => {
        const m = h.models[activeModel];
        return {
          time: h.time,
          t: m?.temperature ?? null,
          rain: m?.rain ?? null,
          snow: m?.snowfall ?? null,
          precipTotal:
            m?.rain != null || m?.snowfall != null ? (m?.rain ?? 0) + (m?.snowfall ?? 0) : null,
          wind: m?.wind ?? null,
          windDir: m?.windDirection ?? null,
          code: m?.weatherCode ?? null,
        };
      }),
    [limitedHourly, activeModel],
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const [containerW, setContainerW] = useState(0);

  useEffect(() => {
    if (!scrollRef.current) return;
    const el = scrollRef.current;
    const update = () => setContainerW(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto-scroll to "now" once on mount / when data length changes
  useEffect(() => {
    if (!scrollRef.current || !data.length) return;
    const nowTs = new Date(nowIso).getTime();
    const idx = data.findIndex((d) => new Date(d.time).getTime() >= nowTs);
    if (idx > 0) {
      scrollRef.current.scrollLeft = Math.max(0, (idx - 2) * CELL_W);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.length]);

  if (!data.length) return null;

  const naturalW = data.length * CELL_W;
  const chartW = Math.max(naturalW, containerW || naturalW);
  const cellW = chartW / data.length;

  const nowTs = new Date(nowIso).getTime();
  const startTs = new Date(data[0].time).getTime();
  const hasPast = nowTs > startTs;

  const maxPrecip = Math.max(0.5, ...data.map((d) => d.precipTotal ?? 0));

  const modelCfg = WEATHER_MODELS[activeModel];
  const modelColor = modelCfg?.color ?? "var(--color-model-ecmwf)";

  return (
    <div className="glass rounded-2xl p-4 md:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-mono text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Hodinová předpověď · 48 h
          </h2>
          <p className="text-xs text-muted-foreground">
            Model {modelCfg?.displayName ?? activeModel} · teplota, ikona, srážky
          </p>
        </div>
        <ToggleGroup
          type="single"
          value={activeModel}
          onValueChange={(v) => v && onModelChange(v as ModelKey)}
          size="sm"
          variant="outline"
        >
          {enabledModels.map((k) => {
            const cfg = WEATHER_MODELS[k];
            return (
              <ToggleGroupItem
                key={k}
                value={k}
                className="h-7 px-2 font-mono text-[11px] data-[state=on]:bg-transparent"
                style={
                  activeModel === k ? { color: cfg?.color, borderColor: cfg?.color } : undefined
                }
              >
                {cfg?.shortName ?? k}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </div>

      <div ref={scrollRef} className="overflow-x-auto -mx-1 px-1">
        <div style={{ width: chartW }}>
          {/* Header row: day / hour / icon / temp */}
          <HeaderRow data={data} cellW={cellW} nowTs={nowTs} />

          {/* Temperature area */}
          <TempArea
            data={data}
            width={chartW}
            height={AREA_H}
            color={modelColor}
            nowIso={nowIso}
            hasPast={hasPast}
            startTime={data[0].time}
          />

          {/* Precipitation bars */}
          <PrecipBars
            data={data}
            width={chartW}
            height={BAR_H}
            nowIso={nowIso}
            hasPast={hasPast}
            startTime={data[0].time}
            maxPrecip={maxPrecip}
            cellW={cellW}
          />

          {/* Wind direction arrows row */}
          <WindRow data={data} cellW={cellW} nowTs={nowTs} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: "var(--color-rain)" }}
          />
          Déšť (mm)
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: "var(--color-snow)" }}
          />
          Sníh (mm)
        </span>
        <span>Šedý pás = minulost · svislá čára = teď</span>
      </div>
    </div>
  );
}

function HeaderRow({ data, cellW, nowTs }: { data: Row[]; cellW: number; nowTs: number }) {
  let lastDay = "";
  return (
    <div className="flex">
      {data.map((d) => {
        const dt = new Date(d.time);
        const dayKey = dt.toDateString();
        const showDay = dayKey !== lastDay;
        lastDay = dayKey;
        const dayLabel = new Intl.DateTimeFormat("cs-CZ", {
          weekday: "short",
          day: "numeric",
        }).format(dt);
        const isPast = dt.getTime() < nowTs - 30 * 60 * 1000;
        const isCurrent = Math.abs(dt.getTime() - nowTs) <= 30 * 60 * 1000;
        const meta = getWeatherMeta(d.code, dt.getHours() >= 6 && dt.getHours() < 20);
        const Icon = meta.icon;
        return (
          <div
            key={d.time}
            style={{ width: cellW }}
            className={[
              "flex shrink-0 flex-col items-center justify-end gap-1 pb-1 pt-1 text-center",
              isPast ? "opacity-40" : "",
              isCurrent ? "rounded-md bg-foreground/5 ring-1 ring-foreground/20" : "",
            ].join(" ")}
          >
            <div className="h-4 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
              {showDay ? dayLabel : ""}
            </div>
            <div className="font-mono text-[11px] text-muted-foreground">{formatHour(d.time)}</div>
            <Icon className="h-5 w-5 text-foreground/80" strokeWidth={1.6} />
            <div
              className="font-mono text-base font-semibold tabular-nums"
              style={{ color: tempColor(d.t) }}
              title={meta.label}
            >
              {d.t == null ? "—" : `${Math.round(d.t)}°`}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Wind direction arrows + speed row */
function WindRow({ data, cellW, nowTs }: { data: Row[]; cellW: number; nowTs: number }) {
  return (
    <div className="mt-1 flex border-t border-border/20 pt-1">
      {data.map((d) => {
        const dt = new Date(d.time);
        const isPast = dt.getTime() < nowTs - 30 * 60 * 1000;
        return (
          <div
            key={d.time}
            style={{ width: cellW }}
            className={`flex shrink-0 flex-col items-center gap-0.5 py-0.5 ${isPast ? "opacity-30" : ""}`}
          >
            {d.windDir != null ? (
              <svg
                width={14}
                height={14}
                viewBox="0 0 24 24"
                style={{ transform: `rotate(${d.windDir}deg)` }}
                className="text-muted-foreground"
              >
                <path d="M12 2L8 10h8L12 2z" fill="currentColor" opacity={0.7} />
                <line
                  x1="12"
                  y1="10"
                  x2="12"
                  y2="20"
                  stroke="currentColor"
                  strokeWidth="2"
                  opacity={0.4}
                />
              </svg>
            ) : (
              <span style={{ width: 14, height: 14 }} />
            )}
            <span className="font-mono text-[9px] text-muted-foreground tabular-nums">
              {d.wind != null ? Math.round(d.wind) : ""}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function TempArea({
  data,
  width,
  height,
  color,
  nowIso,
  hasPast,
  startTime,
}: {
  data: Row[];
  width: number;
  height: number;
  color: string;
  nowIso: string;
  hasPast: boolean;
  startTime: string;
}) {
  return (
    <div style={{ width, height }}>
      <AreaChart data={data} width={width} height={height} margin={CHART_MARGIN}>
        <defs>
          <linearGradient id="stripTempFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.55} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis dataKey="time" hide padding={{ left: 0, right: 0 }} />
        <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
        <Tooltip
          content={<StripTooltip />}
          cursor={{ stroke: "var(--foreground)", strokeOpacity: 0.25 }}
        />
        {hasPast && (
          <ReferenceArea x1={startTime} x2={nowIso} fill="var(--muted)" fillOpacity={0.2} />
        )}
        <ReferenceLine x={nowIso} stroke="var(--foreground)" strokeDasharray="3 3" />
        <Area
          type="monotone"
          dataKey="t"
          stroke={color}
          strokeWidth={2}
          fill="url(#stripTempFill)"
          isAnimationActive={false}
          connectNulls
        />
      </AreaChart>
    </div>
  );
}

function PrecipBars({
  data,
  width,
  height,
  nowIso,
  hasPast,
  startTime,
  maxPrecip,
  cellW,
}: {
  data: Row[];
  width: number;
  height: number;
  nowIso: string;
  hasPast: boolean;
  startTime: string;
  maxPrecip: number;
  cellW: number;
}) {
  const barSize = Math.max(4, Math.min(cellW - 10, 22));
  return (
    <div style={{ width, height }} className="relative">
      <BarChart data={data} width={width} height={height} margin={CHART_MARGIN} barCategoryGap={0}>
        <XAxis dataKey="time" hide padding={{ left: 0, right: 0 }} />
        <YAxis hide domain={[0, maxPrecip * 1.4]} />
        <Tooltip content={<StripTooltip />} cursor={{ fill: "var(--muted)", fillOpacity: 0.2 }} />
        {hasPast && (
          <ReferenceArea x1={startTime} x2={nowIso} fill="var(--muted)" fillOpacity={0.2} />
        )}
        <ReferenceLine x={nowIso} stroke="var(--foreground)" strokeDasharray="3 3" />
        <Bar
          dataKey="rain"
          stackId="p"
          fill="var(--color-rain)"
          isAnimationActive={false}
          barSize={barSize}
          radius={[2, 2, 0, 0]}
        />
        <Bar
          dataKey="snow"
          stackId="p"
          fill="var(--color-snow)"
          isAnimationActive={false}
          barSize={barSize}
          radius={[2, 2, 0, 0]}
        />
      </BarChart>
      {/* Overlay labels — precise value per hour when >= 0.1 mm */}
      <div className="pointer-events-none absolute inset-0 flex">
        {data.map((d) => {
          const v = d.precipTotal ?? 0;
          const show = v >= 0.1;
          return (
            <div
              key={d.time}
              style={{ width: cellW }}
              className="flex shrink-0 items-start justify-center pt-0.5"
            >
              <span
                className="font-mono text-[10px] font-semibold tabular-nums"
                style={{ color: "var(--color-rain)", opacity: show ? 1 : 0 }}
              >
                {v >= 10 ? Math.round(v) : v.toFixed(1)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- props z Recharts Tooltip
function StripTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length || !label) return null;
  const row: Row = payload[0].payload;
  const meta = getWeatherMeta(row.code);
  const Icon = meta.icon;
  return (
    <div className="glass rounded-lg p-2.5 text-xs font-mono shadow-xl">
      <div className="mb-1 flex items-center gap-2 border-b border-border/40 pb-1">
        <Icon className="h-3.5 w-3.5" />
        <span className="font-semibold">
          {new Intl.DateTimeFormat("cs-CZ", {
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date(label))}
        </span>
        <span className="text-muted-foreground">· {meta.label}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
        <span className="text-muted-foreground">Teplota</span>
        <span className="text-right">{formatNumber(row.t, 1)}°C</span>
        <span className="text-muted-foreground">Déšť</span>
        <span className="text-right">{formatNumber(row.rain, 1)} mm</span>
        <span className="text-muted-foreground">Sníh</span>
        <span className="text-right">{formatNumber(row.snow, 2)} mm</span>
        <span className="text-muted-foreground">Vítr</span>
        <span className="text-right">{formatNumber(row.wind, 0)} km/h</span>
        {row.windDir != null && (
          <>
            <span className="text-muted-foreground">Směr</span>
            <span className="text-right">{Math.round(row.windDir)}°</span>
          </>
        )}
      </div>
    </div>
  );
}
