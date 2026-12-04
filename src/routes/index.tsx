import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, lazy, Suspense, type ComponentType } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Header, LOCATION_PRESETS } from "@/components/meteo/Header";
import { CurrentNowCard } from "@/components/meteo/CurrentNowCard";
import { ForecastStrip } from "@/components/meteo/ForecastStrip";
import { MeteogramComparison } from "@/components/meteo/MeteogramComparison";
import { PrecipitationAnalysis } from "@/components/meteo/PrecipitationAnalysis";
import { HourlyTable } from "@/components/meteo/HourlyTable";
import { useWeatherModels } from "@/hooks/useWeatherModels";
import { useRainviewerFrames } from "@/hooks/useRainviewerFrames";
import { DEFAULT_ENABLED_MODELS, type ModelKey } from "@/lib/weatherModelsConfig";
import type { RadarMap as RadarMapType } from "@/components/meteo/RadarMap";

function useRadarMap(): ComponentType<React.ComponentProps<typeof RadarMapType>> | null {
  const [Comp, setComp] = useState<ComponentType<React.ComponentProps<typeof RadarMapType>> | null>(
    null,
  );
  useEffect(() => {
    let alive = true;
    import("@/components/meteo/RadarMap").then((m) => {
      if (alive) setComp(() => m.RadarMap);
    });
    return () => {
      alive = false;
    };
  }, []);
  return Comp;
}

export const Route = createFileRoute("/")({
  component: Index,
});

function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const set = () => setMobile(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return mobile;
}

function Index() {
  const [presetId, setPresetId] = useState("prague");
  const [lat, setLat] = useState(50.088);
  const [lon, setLon] = useState(14.42);
  const [realElevation, setRealElevation] = useState<number | null>(null);
  const [tab, setTab] = useState("comparison");
  const [activeModel, setActiveModel] = useState<ModelKey>("iconD2");
  const isMobile = useIsMobile();

  const weather = useWeatherModels(lat, lon, DEFAULT_ENABLED_MODELS);
  const radar = useRainviewerFrames();
  const RadarMapComp = useRadarMap();

  const handlePreset = (id: string) => {
    setPresetId(id);
    const p = LOCATION_PRESETS.find((x) => x.id === id);
    if (p && id !== "custom") {
      setLat(p.lat);
      setLon(p.lon);
    }
  };

  const handleLocationChange = (newLat: number, newLon: number) => {
    setLat(newLat);
    setLon(newLon);
    setPresetId("custom");
  };

  const handleRefresh = () => {
    weather.refetch();
    radar.refetch();
  };

  const nowIso = new Date().toISOString();

  const radarFallback = (
    <div className="glass grid h-[400px] place-items-center rounded-2xl">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  const radarPanel = radar.error ? (
    <ErrorCard message={radar.error} onRetry={radar.refetch} />
  ) : RadarMapComp ? (
    <RadarMapComp
      lat={lat}
      lon={lon}
      host={radar.host}
      frames={radar.frames}
      resizeTrigger={tab}
      heightClass={isMobile ? "h-[380px]" : "h-[520px]"}
      onLocationChange={handleLocationChange}
    />
  ) : (
    radarFallback
  );

  const isLoading = weather.loading && !weather.hourly.length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[1400px] space-y-4 p-3 md:p-6">
        <Header
          presetId={presetId}
          lat={lat}
          lon={lon}
          elevation={weather.elevation}
          realElevation={realElevation}
          lastFetchedAt={weather.lastFetchedAt}
          loading={weather.loading || radar.loading}
          enabledModels={weather.enabledModels}
          onPresetChange={handlePreset}
          onLatChange={(v) => {
            setLat(v);
            setPresetId("custom");
          }}
          onLonChange={(v) => {
            setLon(v);
            setPresetId("custom");
          }}
          onRealElevationChange={setRealElevation}
          onRefresh={handleRefresh}
        />

        <CurrentNowCard
          current={weather.current}
          hourly={weather.hourly}
          enabledModels={weather.enabledModels}
        />

        {isLoading ? (
          <Skeleton className="h-[620px] w-full rounded-2xl" />
        ) : weather.error ? (
          <ErrorCard message={weather.error} onRetry={weather.refetch} />
        ) : (
          <>
            {/* Compact forecast strip (single model) */}
            <ForecastStrip
              hourly={weather.hourly}
              nowIso={nowIso}
              activeModel={activeModel}
              onModelChange={setActiveModel}
              enabledModels={weather.enabledModels}
            />

            {/* Main tabbed content */}
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList
                className={
                  isMobile ? "grid w-full grid-cols-4" : "grid w-full grid-cols-4 max-w-xl"
                }
              >
                <TabsTrigger value="comparison">Srovnání</TabsTrigger>
                <TabsTrigger value="precipitation">Srážky</TabsTrigger>
                <TabsTrigger value="radar">Mapa</TabsTrigger>
                <TabsTrigger value="table">Tabulka</TabsTrigger>
              </TabsList>

              <TabsContent value="comparison" className="mt-4">
                <MeteogramComparison
                  hourly={weather.hourly}
                  nowIso={nowIso}
                  enabledModels={weather.enabledModels}
                />
              </TabsContent>

              <TabsContent value="precipitation" className="mt-4">
                <PrecipitationAnalysis
                  hourly={weather.hourly}
                  nowIso={nowIso}
                  enabledModels={weather.enabledModels}
                />
              </TabsContent>

              <TabsContent value="radar" className="mt-4">
                {radarPanel}
              </TabsContent>

              <TabsContent value="table" className="mt-4">
                <HourlyTable
                  hourly={weather.hourly}
                  nowIso={nowIso}
                  enabledModels={weather.enabledModels}
                />
              </TabsContent>
            </Tabs>
          </>
        )}

        <footer className="pt-4 pb-8 text-center font-mono text-[11px] text-muted-foreground">
          Data · Open-Meteo (ICON-D2, ICON-EU, ECMWF IFS, GFS, ARPEGE) · RainViewer · OpenStreetMap
        </footer>
      </div>
    </div>
  );
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert variant="destructive" className="glass">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Nepodařilo se načíst data</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <span className="font-mono text-xs">{message}</span>
        <Button size="sm" variant="outline" onClick={onRetry} className="w-fit">
          Zkusit znovu
        </Button>
      </AlertDescription>
    </Alert>
  );
}
