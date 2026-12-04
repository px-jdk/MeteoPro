const HOUR_FMT = new Intl.DateTimeFormat("cs-CZ", {
  hour: "2-digit",
  minute: "2-digit",
});
const DAY_HOUR_FMT = new Intl.DateTimeFormat("cs-CZ", {
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const FULL_FMT = new Intl.DateTimeFormat("cs-CZ", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function formatHour(iso: string): string {
  return HOUR_FMT.format(new Date(iso));
}
export function formatDayHour(iso: string): string {
  return DAY_HOUR_FMT.format(new Date(iso));
}
export function formatFull(d: Date | string): string {
  return FULL_FMT.format(typeof d === "string" ? new Date(d) : d);
}

export function formatNumber(n: number | null | undefined, digits = 1): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toLocaleString("cs-CZ", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Environmental lapse rate ≈ 0.65 °C / 100 m. dz in meters (real - model). */
export function lapseRateCorrection(dzMeters: number): number {
  return -(dzMeters / 100) * 0.65;
}

export function mean(values: Array<number | null | undefined>): number | null {
  const vs = values.filter((v): v is number => v != null && !Number.isNaN(v));
  if (!vs.length) return null;
  return vs.reduce((a, b) => a + b, 0) / vs.length;
}

/**
 * Map a temperature (°C) to an oklch color running from deep cold blue to hot red.
 * Used for coloring the per-hour temperature label in the forecast strip.
 */
export function tempColor(t: number | null | undefined): string {
  if (t == null || Number.isNaN(t)) return "var(--muted-foreground)";
  // clamp -20..35 -> hue 260 (blue) .. 25 (red)
  const clamped = Math.max(-20, Math.min(35, t));
  const k = (clamped + 20) / 55; // 0..1
  const hue = 260 - k * 235; // 260 -> 25
  const chroma = 0.13 + Math.abs(k - 0.5) * 0.1;
  const light = 0.78 - Math.abs(k - 0.5) * 0.08;
  return `oklch(${light.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
}
