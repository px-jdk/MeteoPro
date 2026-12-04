import { RefreshCw, MapPin, Mountain, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatFull, formatNumber, lapseRateCorrection } from "@/lib/meteoFormat";
import { WEATHER_MODELS, type ModelKey } from "@/lib/weatherModelsConfig";

export interface LocationPreset {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export const LOCATION_PRESETS: LocationPreset[] = [
  { id: "prague", name: "Praha", lat: 50.088, lon: 14.42 },
  { id: "brno", name: "Brno", lat: 49.195, lon: 16.606 },
  { id: "ostrava", name: "Ostrava", lat: 49.82, lon: 18.263 },
  { id: "plzen", name: "Plzeň", lat: 49.747, lon: 13.378 },
  { id: "jested", name: "Ještěd", lat: 50.734, lon: 14.984 },
  { id: "snezka", name: "Sněžka", lat: 50.736, lon: 15.74 },
  { id: "custom", name: "Vlastní souřadnice", lat: 0, lon: 0 },
];

interface HeaderProps {
  presetId: string;
  lat: number;
  lon: number;
  elevation: number | null;
  realElevation: number | null;
  lastFetchedAt: Date | null;
  loading: boolean;
  enabledModels: ModelKey[];
  onPresetChange: (id: string) => void;
  onLatChange: (v: number) => void;
  onLonChange: (v: number) => void;
  onRealElevationChange: (v: number | null) => void;
  onRefresh: () => void;
}

export function Header(props: HeaderProps) {
  const {
    presetId,
    lat,
    lon,
    elevation,
    realElevation,
    lastFetchedAt,
    loading,
    enabledModels,
    onPresetChange,
    onLatChange,
    onLonChange,
    onRealElevationChange,
    onRefresh,
  } = props;

  const dz = elevation != null && realElevation != null ? realElevation - elevation : null;
  const correction = dz != null ? lapseRateCorrection(dz) : null;

  // Build model list string
  const modelNames = enabledModels
    .map((k) => WEATHER_MODELS[k]?.shortName)
    .filter(Boolean)
    .join(" · ");

  return (
    <header className="glass rounded-2xl p-4 md:p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <MapPin className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-mono text-xl font-semibold tracking-tight sm:text-2xl">
              MeteoPro Core
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              Multi-model dashboard · {modelNames}
            </p>
          </div>
        </div>
        <Button onClick={onRefresh} disabled={loading} size="sm" className="shrink-0 gap-2">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Aktualizovat data
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Label className="text-xs text-muted-foreground">Lokalita</Label>
          <Select value={presetId} onValueChange={onPresetChange}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LOCATION_PRESETS.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Lat</Label>
          <Input
            type="number"
            step="0.001"
            value={lat}
            onChange={(e) => onLatChange(parseFloat(e.target.value))}
            className="mt-1 font-mono"
          />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Lon</Label>
          <Input
            type="number"
            step="0.001"
            value={lon}
            onChange={(e) => onLonChange(parseFloat(e.target.value))}
            className="mt-1 font-mono"
          />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Skutečná n.m. (m)</Label>
          <Input
            type="number"
            step="10"
            placeholder="volitelné"
            value={realElevation ?? ""}
            onChange={(e) =>
              onRealElevationChange(e.target.value === "" ? null : parseFloat(e.target.value))
            }
            className="mt-1 font-mono"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="secondary" className="gap-1 font-mono">
          <MapPin className="h-3 w-3" />
          {lat.toFixed(4)}, {lon.toFixed(4)}
        </Badge>
        <Badge variant="secondary" className="gap-1 font-mono">
          <Mountain className="h-3 w-3" />
          Model n.m.: {elevation != null ? `${formatNumber(elevation, 0)} m` : "—"}
        </Badge>
        {dz != null && (
          <Badge
            variant="outline"
            className="gap-1 font-mono"
            title="Korekce dle standardního environmentálního gradientu ≈ 0.65 °C / 100 m"
          >
            Δh {dz > 0 ? "+" : ""}
            {formatNumber(dz, 0)} m · korekce T ≈ {correction! > 0 ? "+" : ""}
            {formatNumber(correction!, 1)} °C
          </Badge>
        )}
        <span className="ml-auto font-mono">
          Poslední fetch:{" "}
          <span className="text-foreground">{lastFetchedAt ? formatFull(lastFetchedAt) : "—"}</span>
        </span>
      </div>

      {/* Model color legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/30 pt-3">
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Modely:</span>
        {enabledModels.map((k) => {
          const cfg = WEATHER_MODELS[k];
          if (!cfg) return null;
          return (
            <span key={k} className="flex items-center gap-1 font-mono text-[11px]">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: cfg.color }}
              />
              <span title={`${cfg.displayName} · ${cfg.resolution} · ${cfg.region}`}>
                {cfg.shortName}
              </span>
            </span>
          );
        })}
      </div>
    </header>
  );
}
