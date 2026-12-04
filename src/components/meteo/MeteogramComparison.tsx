import { useMemo } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HourlyRow, ModelKey } from "@/hooks/useWeatherModels";
import { WEATHER_MODELS, type ModelConfig } from "@/lib/weatherModelsConfig";
import { formatDayHour, formatNumber } from "@/lib/meteoFormat";

/* ------------------------------------------------------------------ */
/*  Wind direction arrow                                               */
/* ------------------------------------------------------------------ */

function WindArrow({
  direction,
  size = 14,
  color,
}: {
  direction: number | null;
  size?: number;
  color?: string;
}) {
  if (direction == null)
    return <span style={{ width: size, height: size, display: "inline-block" }} />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ transform: `rotate(${direction}deg)` }}
    >
      <path d="M12 2L8 10h8L12 2z" fill={color || "currentColor"} opacity={0.8} />
      <line
        x1="12"
        y1="10"
        x2="12"
        y2="22"
        stroke={color || "currentColor"}
        strokeWidth="2"
        opacity={0.5}
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Flattened chart row: every model field gets its own key             */
/* ------------------------------------------------------------------ */

type ChartRow = {
  time: string;
  [key: string]: number | string | null;
};

function buildRows(hourly: HourlyRow[], enabledModels: ModelKey[]): ChartRow[] {
  return hourly.map((h) => {
    const row: ChartRow = { time: h.time };
    enabledModels.forEach((k) => {
      const pt = h.models[k];
      row[`t_${k}`] = pt?.temperature ?? null;
      row[`p_${k}`] = pt?.precipitation ?? null;
      row[`rain_${k}`] = pt?.rain ?? null;
      row[`snow_${k}`] = pt?.snowfall ?? null;
      row[`w_${k}`] = pt?.wind ?? null;
      row[`wd_${k}`] = pt?.windDirection ?? null;
      row[`wg_${k}`] = pt?.windGusts ?? null;
      row[`code_${k}`] = pt?.weatherCode ?? null;
    });
    return row;
  });
}

/* ------------------------------------------------------------------ */
/*  Shared tooltip                                                     */
/* ------------------------------------------------------------------ */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- props z Recharts Tooltip
function ComparisonTooltip({ active, payload, label, enabledModels }: any) {
  if (!active || !payload?.length || !label) return null;
  const row: ChartRow = payload[0].payload;

  return (
    <div className="glass rounded-lg p-3 text-xs font-mono shadow-xl">
      <div className="mb-2 border-b border-border/40 pb-2 font-semibold">
        {formatDayHour(label as string)}
      </div>
      <table className="w-full">
        <thead>
          <tr className="text-[10px] uppercase text-muted-foreground">
            <th className="text-left font-medium">Model</th>
            <th className="text-right font-medium">T °C</th>
            <th className="text-right font-medium">Srážky</th>
            <th className="text-right font-medium">Vítr</th>
            <th className="text-right font-medium">Nár.</th>
            <th className="text-center font-medium">Směr</th>
          </tr>
        </thead>
        <tbody>
          {(enabledModels as ModelKey[]).map((k: ModelKey) => {
            const cfg = WEATHER_MODELS[k];
            return (
              <tr key={k}>
                <td className="pr-3 font-semibold" style={{ color: cfg.color }}>
                  {cfg.shortName}
                </td>
                <td className="text-right">{formatNumber(row[`t_${k}`] as number | null, 1)}°</td>
                <td className="text-right">{formatNumber(row[`p_${k}`] as number | null, 1)}</td>
                <td className="text-right">{formatNumber(row[`w_${k}`] as number | null, 0)}</td>
                <td className="text-right">{formatNumber(row[`wg_${k}`] as number | null, 0)}</td>
                <td className="flex justify-center">
                  <WindArrow
                    direction={row[`wd_${k}`] as number | null}
                    size={12}
                    color={cfg.color}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  ChartPanel helper                                                  */
/* ------------------------------------------------------------------ */

function ChartPanel({
  title,
  height,
  children,
}: {
  title?: string;
  height: number;
  children: React.ReactElement;
}) {
  return (
    <div>
      {title && (
        <div className="mb-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          {title}
        </div>
      )}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

interface Props {
  hourly: HourlyRow[];
  nowIso: string;
  enabledModels: ModelKey[];
}

export function MeteogramComparison({ hourly, nowIso, enabledModels }: Props) {
  const data = useMemo(() => buildRows(hourly, enabledModels), [hourly, enabledModels]);

  if (!data.length) return null;

  const startTime = data[0].time;
  const hasPast = new Date(nowIso).getTime() > new Date(startTime).getTime();

  const axisTickStyle = {
    fill: "var(--muted-foreground)",
    fontSize: 11,
    fontFamily: "var(--font-mono)",
  };

  const xAxisProps = {
    dataKey: "time" as const,
    tickFormatter: (v: string) => formatDayHour(v).replace(",", ""),
    tick: axisTickStyle,
    stroke: "var(--border)",
    minTickGap: 40,
  };

  const pastShading = hasPast ? (
    <ReferenceArea x1={startTime} x2={nowIso} fill="var(--muted)" fillOpacity={0.15} />
  ) : null;

  const nowLine = (
    <ReferenceLine
      x={nowIso}
      stroke="var(--foreground)"
      strokeDasharray="3 3"
      label={{
        value: "Teď",
        position: "insideTopRight",
        fill: "var(--foreground)",
        fontSize: 10,
      }}
    />
  );

  const nowLineNoLabel = (
    <ReferenceLine x={nowIso} stroke="var(--foreground)" strokeDasharray="3 3" />
  );

  const tooltipContent = <ComparisonTooltip enabledModels={enabledModels} />;

  /* Collect model configs for enabled models */
  const modelCfgs = enabledModels.map((k) => WEATHER_MODELS[k]);

  return (
    <div className="glass rounded-2xl p-4 md:p-5">
      {/* ---- Header + Legend ---- */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-mono text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Srovnání modelů
          </h2>
          <p className="text-xs text-muted-foreground">
            Meteogram — teplota, srážky, vítr a směr větru ze všech modelů
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {modelCfgs.map((cfg) => (
            <span key={cfg.key} className="flex items-center gap-1.5 font-mono">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: cfg.color }}
              />
              {cfg.shortName}
            </span>
          ))}
        </div>
      </div>

      {/* ---- 1. Temperature Chart ---- */}
      <ChartPanel title="Teplota (°C)" height={200}>
        <ComposedChart
          data={data}
          syncId="meteo"
          margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.3} vertical={false} />
          <XAxis {...xAxisProps} />
          <YAxis tick={axisTickStyle} stroke="var(--border)" width={38} />
          <Tooltip
            content={tooltipContent}
            cursor={{ stroke: "var(--foreground)", strokeOpacity: 0.2 }}
          />
          {pastShading}
          {nowLine}
          {enabledModels.map((k) => (
            <Line
              key={k}
              type="monotone"
              dataKey={`t_${k}`}
              stroke={WEATHER_MODELS[k].color}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
          ))}
        </ComposedChart>
      </ChartPanel>

      {/* ---- 2. Precipitation Chart ---- */}
      <div className="mt-4">
        <ChartPanel title="Srážky (mm)" height={160}>
          <ComposedChart
            data={data}
            syncId="meteo"
            margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
          >
            <CartesianGrid stroke="var(--border)" strokeOpacity={0.3} vertical={false} />
            <XAxis {...xAxisProps} />
            <YAxis tick={axisTickStyle} stroke="var(--border)" width={38} />
            <Tooltip
              content={tooltipContent}
              cursor={{ fill: "var(--muted)", fillOpacity: 0.15 }}
            />
            {pastShading}
            {nowLineNoLabel}
            {enabledModels.map((k) => (
              <Bar
                key={k}
                dataKey={`p_${k}`}
                fill={WEATHER_MODELS[k].color}
                fillOpacity={0.7}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ChartPanel>
      </div>

      {/* ---- 3. Wind Speed Chart ---- */}
      <div className="mt-4">
        <ChartPanel title="Vítr (km/h)" height={160}>
          <ComposedChart
            data={data}
            syncId="meteo"
            margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
          >
            <CartesianGrid stroke="var(--border)" strokeOpacity={0.3} vertical={false} />
            <XAxis {...xAxisProps} />
            <YAxis tick={axisTickStyle} stroke="var(--border)" width={38} />
            <Tooltip
              content={tooltipContent}
              cursor={{ fill: "var(--muted)", fillOpacity: 0.15 }}
            />
            {pastShading}
            {nowLineNoLabel}
            {enabledModels.map((k) => (
              <Bar
                key={k}
                dataKey={`w_${k}`}
                fill={WEATHER_MODELS[k].color}
                fillOpacity={0.65}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ChartPanel>
      </div>

      {/* ---- 4. Wind Direction Row ---- */}
      <div className="mt-4">
        <div className="mb-1 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Směr větru
        </div>
        <div className="overflow-x-auto rounded-lg border border-border/30 bg-background/20">
          <table className="w-full border-collapse font-mono text-[10px]">
            <tbody>
              {enabledModels.map((k) => {
                const cfg = WEATHER_MODELS[k];
                return (
                  <tr key={k} className="border-b border-border/20 last:border-0">
                    <td
                      className="sticky left-0 bg-background/80 px-2 py-1 font-semibold whitespace-nowrap"
                      style={{ color: cfg.color, minWidth: 64 }}
                    >
                      {cfg.shortName}
                    </td>
                    {data.map((row, i) => {
                      const dir = row[`wd_${k}`] as number | null;
                      const speed = row[`w_${k}`] as number | null;
                      return (
                        <td key={i} className="px-0.5 py-1 text-center" style={{ minWidth: 28 }}>
                          <div className="flex flex-col items-center gap-0">
                            <WindArrow direction={dir} size={12} color={cfg.color} />
                            <span className="text-muted-foreground leading-none">
                              {speed != null ? Math.round(speed) : "—"}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
