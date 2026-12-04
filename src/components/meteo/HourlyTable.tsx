import { useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { HourlyRow, ModelKey } from "@/hooks/useWeatherModels";
import { WEATHER_MODELS } from "@/lib/weatherModelsConfig";
import { formatDayHour, formatNumber, mean } from "@/lib/meteoFormat";
import { getWeatherMeta } from "@/lib/weatherCodes";

interface Props {
  hourly: HourlyRow[];
  nowIso: string;
  enabledModels: ModelKey[];
}

export function HourlyTable({ hourly, nowIso, enabledModels }: Props) {
  const nowTs = new Date(nowIso).getTime();

  const rows = useMemo(() => {
    return hourly.map((h) => {
      const ts = new Date(h.time).getTime();
      const past = ts < nowTs - 30 * 60_000;
      const current = Math.abs(ts - nowTs) <= 30 * 60_000;

      const temps = enabledModels.map((k) => h.models[k]?.temperature ?? null);
      const rains = enabledModels.map((k) => h.models[k]?.rain ?? null);
      const snows = enabledModels.map((k) => h.models[k]?.snowfall ?? null);
      const winds = enabledModels.map((k) => h.models[k]?.wind ?? null);
      const windDirs = enabledModels.map((k) => h.models[k]?.windDirection ?? null);

      const tMean = mean(temps);
      const rMean = mean(rains);
      const sMean = mean(snows);
      const wMean = mean(winds);
      const dirMean = mean(windDirs);

      const codes = enabledModels
        .map((k) => h.models[k]?.weatherCode)
        .filter((c): c is number => c != null);
      const counts = new Map<number, number>();
      codes.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
      const majorityCode = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

      // Extremer: model with highest absolute deviation across metrics (normalized)
      let extremeModel: ModelKey | null = null;
      let extremeMetric = "";
      let extremeScore = 0;
      const metrics = [
        { name: "T", values: temps, scale: 3 },
        { name: "Srážky", values: rains, scale: 1 },
        { name: "Vítr", values: winds, scale: 8 },
      ];
      enabledModels.forEach((k, idx) => {
        metrics.forEach((m) => {
          const val = idx < m.values.length ? m.values[idx] : null;
          const avg = mean(m.values);
          if (val != null && avg != null) {
            const dev = Math.abs(val - avg) / m.scale;
            if (dev > extremeScore) {
              extremeScore = dev;
              extremeModel = k;
              extremeMetric = m.name;
            }
          }
        });
      });

      return {
        row: h,
        past,
        current,
        tMean,
        rMean,
        sMean,
        wMean,
        dirMean,
        majorityCode,
        // TS zúží `let` přiřazovaný v callbacku na `null`, proto explicitní typ
        extremeModel: extremeModel as ModelKey | null,
        extremeMetric,
        extremeScore,
      };
    });
  }, [hourly, nowTs, enabledModels]);

  return (
    <div className="glass rounded-2xl p-4 md:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          Hodinová tabulka
        </h2>
        <p className="text-xs text-muted-foreground">
          Průměr {enabledModels.length} modelů; "Extrém" = model s nejsilnější odchylkou
        </p>
      </div>
      <div className="max-h-[520px] overflow-auto rounded-xl border border-border/40">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
            <TableRow>
              <TableHead className="font-mono text-xs">Čas</TableHead>
              <TableHead className="text-right font-mono text-xs">Teplota</TableHead>
              <TableHead className="text-right font-mono text-xs">Srážky</TableHead>
              <TableHead className="text-right font-mono text-xs">Vítr</TableHead>
              <TableHead className="font-mono text-xs">Směr</TableHead>
              <TableHead className="font-mono text-xs">Stav</TableHead>
              <TableHead className="font-mono text-xs">Extrém</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const meta = getWeatherMeta(r.majorityCode, true);
              const Icon = meta.icon;
              return (
                <TableRow
                  key={r.row.time}
                  className={
                    r.current
                      ? "bg-primary/10 ring-1 ring-inset ring-primary/40"
                      : r.past
                        ? "opacity-40"
                        : ""
                  }
                >
                  <TableCell className="font-mono text-xs">{formatDayHour(r.row.time)}</TableCell>
                  <TableCell className="text-right font-mono">
                    {formatNumber(r.tMean, 1)} °C
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    <span className="text-[color:var(--color-rain)]">
                      {formatNumber(r.rMean, 1)}
                    </span>
                    {r.sMean != null && r.sMean > 0 && (
                      <>
                        <span className="text-muted-foreground"> / </span>
                        <span className="text-[color:var(--color-snow)]">
                          {formatNumber(r.sMean, 2)}
                        </span>
                      </>
                    )}
                    <span className="text-xs text-muted-foreground"> mm</span>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {formatNumber(r.wMean, 0)}{" "}
                    <span className="text-xs text-muted-foreground">km/h</span>
                  </TableCell>
                  <TableCell>
                    {r.dirMean != null ? (
                      <div className="flex items-center gap-1">
                        <svg
                          width={12}
                          height={12}
                          viewBox="0 0 24 24"
                          style={{ transform: `rotate(${r.dirMean}deg)` }}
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
                        <span className="font-mono text-[10px]">{Math.round(r.dirMean)}°</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-xs">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span>{meta.label}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {r.extremeModel && r.extremeScore > 0.15 ? (
                      <Badge
                        variant="outline"
                        className="font-mono text-[10px]"
                        style={{ color: WEATHER_MODELS[r.extremeModel]?.color }}
                      >
                        {WEATHER_MODELS[r.extremeModel]?.shortName} · {r.extremeMetric}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">shoda</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
