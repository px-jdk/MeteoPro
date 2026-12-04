// Central configuration for all weather models available via Open-Meteo API

export type ModelKey = "ecmwf" | "iconD2" | "iconEu" | "gfs" | "arpege" | "arome" | "bestMatch";

export interface ModelConfig {
  key: ModelKey;
  apiId: string; // Open-Meteo &models= parameter value
  displayName: string;
  shortName: string;
  color: string; // CSS color (oklch)
  cssVar: string; // Tailwind CSS var name
  maxForecastDays: number;
  resolution: string;
  description: string;
  region: string;
}

export const WEATHER_MODELS: Record<ModelKey, ModelConfig> = {
  iconD2: {
    key: "iconD2",
    apiId: "icon_d2",
    displayName: "ICON-D2",
    shortName: "ICON-D2",
    color: "oklch(0.78 0.13 210)",
    cssVar: "--color-model-icon",
    maxForecastDays: 2,
    resolution: "~2 km",
    description: "DWD regionální model pro střední Evropu",
    region: "Střední Evropa",
  },
  iconEu: {
    key: "iconEu",
    apiId: "icon_eu",
    displayName: "ICON-EU",
    shortName: "ICON-EU",
    color: "oklch(0.72 0.16 195)",
    cssVar: "--color-model-icon-eu",
    maxForecastDays: 5,
    resolution: "~7 km",
    description: "DWD evropský model",
    region: "Evropa",
  },
  ecmwf: {
    key: "ecmwf",
    apiId: "ecmwf_ifs025",
    displayName: "ECMWF IFS",
    shortName: "ECMWF",
    color: "oklch(0.78 0.16 70)",
    cssVar: "--color-model-ecmwf",
    maxForecastDays: 10,
    resolution: "~25 km",
    description: "Evropské centrum pro střednědobé předpovědi",
    region: "Globální",
  },
  gfs: {
    key: "gfs",
    apiId: "gfs_seamless",
    displayName: "GFS Seamless",
    shortName: "GFS",
    color: "oklch(0.72 0.22 330)",
    cssVar: "--color-model-gfs",
    maxForecastDays: 16,
    resolution: "~13 km",
    description: "NOAA Global Forecast System",
    region: "Globální",
  },
  arpege: {
    key: "arpege",
    apiId: "meteofrance_arpege_europe",
    displayName: "ARPEGE Europe",
    shortName: "ARPEGE",
    color: "oklch(0.70 0.18 150)",
    cssVar: "--color-model-arpege",
    maxForecastDays: 4,
    resolution: "~11 km",
    description: "Météo-France evropský model",
    region: "Evropa",
  },
  arome: {
    key: "arome",
    apiId: "meteofrance_arome_france_hd",
    displayName: "AROME France HD",
    shortName: "AROME",
    color: "oklch(0.68 0.20 280)",
    cssVar: "--color-model-arome",
    maxForecastDays: 2,
    resolution: "~1.3 km",
    description: "Météo-France vysoké rozlišení (omezené pokrytí ČR)",
    region: "Francie + okolí",
  },
  bestMatch: {
    key: "bestMatch",
    apiId: "best_match",
    displayName: "Best Match",
    shortName: "Best",
    color: "oklch(0.80 0.10 50)",
    cssVar: "--color-model-best",
    maxForecastDays: 7,
    resolution: "auto",
    description: "Automatický výběr nejlepšího modelu",
    region: "Auto",
  },
};

/** Default models enabled for comparison (subset for performance) */
export const DEFAULT_ENABLED_MODELS: ModelKey[] = ["iconD2", "iconEu", "ecmwf", "gfs", "arpege"];

/** All model keys for iteration */
export const ALL_MODEL_KEYS = Object.keys(WEATHER_MODELS) as ModelKey[];

/** Get display color for a model */
export function getModelColor(key: ModelKey): string {
  return WEATHER_MODELS[key]?.color ?? "oklch(0.6 0 0)";
}

/** Get display label */
export function getModelLabel(key: ModelKey): string {
  return WEATHER_MODELS[key]?.shortName ?? key;
}

/** API suffixes used to parse Open-Meteo multi-model response */
export function getApiSuffix(key: ModelKey): string {
  return WEATHER_MODELS[key]?.apiId ?? key;
}
