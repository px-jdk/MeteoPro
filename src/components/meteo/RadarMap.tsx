import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Pane, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Play, Pause, ChevronLeft, ChevronRight, Radar, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import type { RadarFrame } from "@/hooks/useRainviewerFrames";
import { formatFull } from "@/lib/meteoFormat";

function InvalidateOnResize({ trigger }: { trigger: unknown }) {
  const map = useMap();
  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 60);
    return () => clearTimeout(id);
  }, [map, trigger]);
  return null;
}

function Recenter({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lon], map.getZoom());
  }, [map, lat, lon]);
  return null;
}

/** Click on map to move marker */
function ClickHandler({
  onLocationChange,
}: {
  onLocationChange?: (lat: number, lon: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (onLocationChange) {
        onLocationChange(parseFloat(e.latlng.lat.toFixed(4)), parseFloat(e.latlng.lng.toFixed(4)));
      }
    },
  });
  return null;
}

const markerIcon = L.divIcon({
  className: "meteo-marker meteo-marker-draggable",
  html: `<div style="width:28px;height:28px;border-radius:50%;background:oklch(0.7 0.2 30 / 0.2);border:2.5px solid oklch(0.75 0.2 30);display:grid;place-items:center;box-shadow:0 0 0 5px oklch(0.7 0.2 30 / 0.12), 0 2px 8px rgba(0,0,0,0.3);cursor:grab;transition:box-shadow 0.2s"><div style="width:8px;height:8px;border-radius:50%;background:oklch(0.85 0.22 30)"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

/** Draggable marker component */
function DraggableMarker({
  lat,
  lon,
  onLocationChange,
}: {
  lat: number;
  lon: number;
  onLocationChange?: (lat: number, lon: number) => void;
}) {
  const markerRef = useRef<L.Marker>(null);

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker && onLocationChange) {
          const pos = marker.getLatLng();
          onLocationChange(parseFloat(pos.lat.toFixed(4)), parseFloat(pos.lng.toFixed(4)));
        }
      },
    }),
    [onLocationChange],
  );

  return (
    <Marker
      draggable={!!onLocationChange}
      eventHandlers={eventHandlers}
      position={[lat, lon]}
      icon={markerIcon}
      ref={markerRef}
    />
  );
}

interface Props {
  lat: number;
  lon: number;
  host: string | null;
  frames: RadarFrame[];
  resizeTrigger?: unknown;
  heightClass?: string;
  onLocationChange?: (lat: number, lon: number) => void;
}

export function RadarMap({
  lat,
  lon,
  host,
  frames,
  resizeTrigger,
  heightClass = "h-[520px]",
  onLocationChange,
}: Props) {
  const initialIdx = useMemo(() => {
    const past = frames.filter((f) => f.kind === "past").length;
    return Math.max(0, past - 1); // most recent past frame
  }, [frames]);
  const [idx, setIdx] = useState(initialIdx);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setIdx(initialIdx);
  }, [initialIdx]);

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    timerRef.current = setInterval(() => {
      setIdx((i) => (i + 1) % frames.length);
    }, 700);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, frames.length]);

  const current = frames[idx];
  const tileUrl = host && current ? `${host}${current.path}/256/{z}/{x}/{y}/2/1_1.png` : null;

  return (
    <div className="glass flex flex-col rounded-2xl p-3 md:p-4">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          <Radar className="h-4 w-4" />
          Radar · RainViewer
        </div>
        <div className="font-mono text-xs">
          {current ? (
            <>
              <span className={current.kind === "nowcast" ? "text-amber-400" : "text-foreground"}>
                {current.kind === "nowcast" ? "Nowcast" : "Minulost"}
              </span>
              <span className="ml-2 text-muted-foreground">
                {formatFull(new Date(current.time * 1000))}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Načítání…</span>
          )}
        </div>
      </div>

      {/* Coordinate display */}
      {onLocationChange && (
        <div className="mb-2 flex items-center gap-2 px-1 font-mono text-[11px] text-muted-foreground">
          <MapPin className="h-3 w-3" />
          <span>
            {lat.toFixed(4)}, {lon.toFixed(4)}
          </span>
          <span className="text-[10px] opacity-60">· klikni nebo přetáhni marker</span>
        </div>
      )}

      <div className={`overflow-hidden rounded-xl border border-border/40 ${heightClass}`}>
        <MapContainer
          center={[lat, lon]}
          zoom={7}
          scrollWheelZoom
          style={{ height: "100%", width: "100%" }}
        >
          <Pane name="basePane" className="osm-dark-base" style={{ zIndex: 200 }}>
            <TileLayer
              pane="basePane"
              attribution="&copy; OpenStreetMap"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </Pane>
          <Pane name="radarPane" style={{ zIndex: 450, mixBlendMode: "screen" as const }}>
            {tileUrl && <TileLayer key={tileUrl} pane="radarPane" url={tileUrl} opacity={0.85} />}
          </Pane>
          <DraggableMarker lat={lat} lon={lon} onLocationChange={onLocationChange} />
          <ClickHandler onLocationChange={onLocationChange} />
          <Recenter lat={lat} lon={lon} />
          <InvalidateOnResize trigger={resizeTrigger} />
        </MapContainer>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8"
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          disabled={idx === 0}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          size="icon"
          variant="secondary"
          className="h-8 w-8"
          onClick={() => setPlaying((p) => !p)}
          disabled={frames.length === 0}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8"
          onClick={() => setIdx((i) => Math.min(frames.length - 1, i + 1))}
          disabled={idx >= frames.length - 1}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Slider
          value={[idx]}
          min={0}
          max={Math.max(0, frames.length - 1)}
          step={1}
          onValueChange={(v) => setIdx(v[0] ?? 0)}
          className="mx-2 flex-1"
        />
        <span className="font-mono text-[11px] text-muted-foreground">
          {frames.length ? `${idx + 1}/${frames.length}` : "0/0"}
        </span>
      </div>
    </div>
  );
}
