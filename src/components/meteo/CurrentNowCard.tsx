import { Droplets, Thermometer, Wind } from "lucide-react";
import { getWeatherMeta } from "@/lib/weatherCodes";
import { formatFull, formatNumber } from "@/lib/meteoFormat";
import type { CurrentSnapshot, HourlyRow, ModelKey } from "@/hooks/useWeatherModels";
import { WEATHER_MODELS } from "@/lib/weatherModelsConfig";

interface Props {
  current: CurrentSnapshot | null;
  hourly: HourlyRow[];
  enabledModels: ModelKey[];
}

export function CurrentNowCard({ current, hourly, enabledModels }: Props) {
  if (!current) return null;
  const meta = getWeatherMeta(current.weatherCode, current.isDay);
  const Icon = meta.icon;

  // Match to nearest hourly row for model comparison
  const curTs = new Date(current.time).getTime();
  const nearest = hourly.reduce<HourlyRow | null>((acc, row) => {
    if (!acc) return row;
    return Math.abs(new Date(row.time).getTime() - curTs) <
      Math.abs(new Date(acc.time).getTime() - curTs)
      ? row
      : acc;
  }, null);

  const deltas: Array<{ key: ModelKey; delta: number | null }> = enabledModels.map((k) => ({
    key: k,
    delta:
      nearest && nearest.models[k]?.temperature != null && current.temperature != null
        ? nearest.models[k]!.temperature! - current.temperature
        : null,
  }));

  return (
    <div className="glass rounded-2xl p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-8 w-8" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-muted-foreground">
              Nyní · reálný stav
            </div>
            <div className="font-mono text-4xl font-semibold leading-none">
              {formatNumber(current.temperature, 1)}
              <span className="text-xl text-muted-foreground"> °C</span>
            </div>
            <div className="mt-1 text-sm text-foreground/80">{meta.label}</div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 text-sm font-mono">
          <Metric
            icon={<Wind className="h-4 w-4" />}
            label="Vítr"
            value={`${formatNumber(current.wind, 0)} km/h`}
          />
          <Metric
            icon={<Droplets className="h-4 w-4" />}
            label="Vlhkost"
            value={`${formatNumber(current.humidity, 0)} %`}
          />
          <Metric
            icon={<Thermometer className="h-4 w-4" />}
            label="Srážky"
            value={`${formatNumber(current.precipitation, 1)} mm`}
          />
        </div>
      </div>

      <div className="mt-4 border-t border-border/40 pt-3">
        <div className="mb-2 text-xs uppercase tracking-widest text-muted-foreground">
          Odchylka modelů vs. realita (nejbližší hodina)
        </div>
        <div className="flex flex-wrap gap-2">
          {deltas.map(({ key, delta }) => {
            const cfg = WEATHER_MODELS[key];
            return (
              <div
                key={key}
                className="flex items-baseline gap-2 rounded-lg border border-border/40 bg-background/40 px-3 py-2 font-mono text-sm"
              >
                <span className="text-xs font-semibold" style={{ color: cfg?.color }}>
                  {cfg?.shortName ?? key}
                </span>
                <span
                  className={
                    delta == null
                      ? "text-muted-foreground"
                      : Math.abs(delta) < 1
                        ? "text-emerald-400"
                        : Math.abs(delta) < 2.5
                          ? "text-amber-400"
                          : "text-rose-400"
                  }
                >
                  {delta == null ? "—" : `${delta > 0 ? "+" : ""}${formatNumber(delta, 1)} °C`}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-2 text-xs text-muted-foreground">Měřeno: {formatFull(current.time)}</div>
      </div>
    </div>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="min-w-[90px] rounded-lg border border-border/40 bg-background/40 px-3 py-2">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-1 text-base text-foreground">{value}</div>
    </div>
  );
}
