import { useCallback, useEffect, useState } from "react";
import { type ModelKey, WEATHER_MODELS, DEFAULT_ENABLED_MODELS } from "@/lib/weatherModelsConfig";

export type { ModelKey } from "@/lib/weatherModelsConfig";

export interface HourlyPoint {
  time: string; // ISO local
  temperature: number | null;
  precipitation: number | null;
  rain: number | null;
  snowfall: number | null;
  wind: number | null;
  windDirection: number | null; // degrees
  windGusts: number | null;
  weatherCode: number | null;
}

export interface HourlyRow {
  time: string;
  models: Partial<Record<ModelKey, HourlyPoint>>;
}

export interface CurrentSnapshot {
  time: string;
  temperature: number | null;
  humidity: number | null;
  precipitation: number | null;
  rain: number | null;
  snowfall: number | null;
  wind: number | null;
  weatherCode: number | null;
  isDay: boolean;
}

export interface WeatherModelsResult {
  current: CurrentSnapshot | null;
  elevation: number | null;
  timezone: string | null;
  hourly: HourlyRow[];
  enabledModels: ModelKey[];
  lastFetchedAt: Date | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Fetches weather data from Open-Meteo API for multiple models simultaneously.
 * Models that don't cover the given coordinates will return null values gracefully.
 */
export function useWeatherModels(
  lat: number,
  lon: number,
  enabledModels: ModelKey[] = DEFAULT_ENABLED_MODELS,
): WeatherModelsResult {
  const [current, setCurrent] = useState<CurrentSnapshot | null>(null);
  const [elevation, setElevation] = useState<number | null>(null);
  const [timezone, setTimezone] = useState<string | null>(null);
  const [hourly, setHourly] = useState<HourlyRow[]>([]);
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  // Serialize enabledModels to avoid re-running effect on reference changes
  const modelsKey = enabledModels.sort().join(",");

  useEffect(() => {
    const controller = new AbortController();
    async function run() {
      setLoading(true);
      setError(null);
      try {
        // Build API model IDs string
        const apiModelIds = enabledModels
          .map((k) => WEATHER_MODELS[k]?.apiId)
          .filter(Boolean)
          .join(",");

        // Determine max forecast days from enabled models
        const maxDays = Math.max(
          ...enabledModels.map((k) => WEATHER_MODELS[k]?.maxForecastDays ?? 3),
        );

        const params = new URLSearchParams({
          latitude: lat.toFixed(4),
          longitude: lon.toFixed(4),
          hourly:
            "temperature_2m,precipitation,rain,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code",
          models: apiModelIds,
          current:
            "temperature_2m,relative_humidity_2m,precipitation,rain,snowfall,weather_code,wind_speed_10m,is_day",
          forecast_days: String(Math.min(maxDays, 16)),
          timezone: "auto",
          wind_speed_unit: "kmh",
        });
        const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
        const json = await res.json();

        setElevation(num(json.elevation));
        setTimezone(json.timezone ?? null);

        // Parse current conditions
        const cur = json.current ?? {};
        setCurrent({
          time: cur.time,
          temperature: num(cur.temperature_2m),
          humidity: num(cur.relative_humidity_2m),
          precipitation: num(cur.precipitation),
          rain: num(cur.rain),
          snowfall: num(cur.snowfall),
          wind: num(cur.wind_speed_10m),
          weatherCode: num(cur.weather_code),
          isDay: cur.is_day === 1 || cur.is_day === true,
        });

        // Parse hourly data for all models
        const h = json.hourly ?? {};
        const times: string[] = h.time ?? [];
        const nowTs = Date.now();

        // Find index of current hour, take from -2h to end
        let startIdx = times.findIndex((t: string) => new Date(t).getTime() >= nowTs);
        if (startIdx < 0) startIdx = 0;
        startIdx = Math.max(0, startIdx - 2);
        const endIdx = times.length;

        const rows: HourlyRow[] = [];
        for (let i = startIdx; i < endIdx; i++) {
          const time = times[i];
          const models: Partial<Record<ModelKey, HourlyPoint>> = {};

          enabledModels.forEach((k) => {
            const suffix = WEATHER_MODELS[k]?.apiId;
            if (!suffix) return;

            const temperature = num(h[`temperature_2m_${suffix}`]?.[i]);
            // If model returned no data for this location, skip it
            if (temperature === null && num(h[`wind_speed_10m_${suffix}`]?.[i]) === null) {
              return;
            }

            models[k] = {
              time,
              temperature,
              precipitation: num(h[`precipitation_${suffix}`]?.[i]),
              rain: num(h[`rain_${suffix}`]?.[i]),
              snowfall: num(h[`snowfall_${suffix}`]?.[i]),
              wind: num(h[`wind_speed_10m_${suffix}`]?.[i]),
              windDirection: num(h[`wind_direction_10m_${suffix}`]?.[i]),
              windGusts: num(h[`wind_gusts_10m_${suffix}`]?.[i]),
              weatherCode: num(h[`weather_code_${suffix}`]?.[i]),
            };
          });

          rows.push({ time, models });
        }
        setHourly(rows);
        setLastFetchedAt(new Date());
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError((e as Error).message || "Chyba při načítání dat");
      } finally {
        setLoading(false);
      }
    }
    run();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lon, tick, modelsKey]);

  return {
    current,
    elevation,
    timezone,
    hourly,
    enabledModels,
    lastFetchedAt,
    loading,
    error,
    refetch,
  };
}
