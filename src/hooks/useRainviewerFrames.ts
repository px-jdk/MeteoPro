import { useCallback, useEffect, useState } from "react";

export interface RadarFrame {
  time: number; // unix seconds
  path: string;
  kind: "past" | "nowcast";
}

export interface RainviewerResult {
  host: string | null;
  frames: RadarFrame[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useRainviewerFrames(): RainviewerResult {
  const [host, setHost] = useState<string | null>(null);
  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("https://api.rainviewer.com/public/weather-maps.json", {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`RainViewer HTTP ${res.status}`);
        const json = await res.json();
        setHost(json.host ?? "https://tilecache.rainviewer.com");
        const past: RadarFrame[] = (json.radar?.past ?? []).map(
          (f: { time: number; path: string }) => ({
            time: f.time,
            path: f.path,
            kind: "past" as const,
          }),
        );
        const now: RadarFrame[] = (json.radar?.nowcast ?? []).map(
          (f: { time: number; path: string }) => ({
            time: f.time,
            path: f.path,
            kind: "nowcast" as const,
          }),
        );
        setFrames([...past, ...now]);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError((e as Error).message || "Chyba při načítání radaru");
      } finally {
        setLoading(false);
      }
    }
    run();
    return () => controller.abort();
  }, [tick]);

  return { host, frames, loading, error, refetch };
}
