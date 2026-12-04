import {
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudMoon,
  CloudRain,
  CloudDrizzle,
  CloudSnow,
  CloudLightning,
  CloudFog,
  Snowflake,
  type LucideIcon,
} from "lucide-react";

export interface WeatherMeta {
  label: string;
  icon: LucideIcon;
  night?: LucideIcon;
}

// WMO weather interpretation codes (Open-Meteo)
export const WEATHER_CODES: Record<number, WeatherMeta> = {
  0: { label: "Jasno", icon: Sun, night: Moon },
  1: { label: "Převážně jasno", icon: CloudSun, night: CloudMoon },
  2: { label: "Polojasno", icon: CloudSun, night: CloudMoon },
  3: { label: "Zataženo", icon: Cloud },
  45: { label: "Mlha", icon: CloudFog },
  48: { label: "Namrzající mlha", icon: CloudFog },
  51: { label: "Slabé mrholení", icon: CloudDrizzle },
  53: { label: "Mrholení", icon: CloudDrizzle },
  55: { label: "Silné mrholení", icon: CloudDrizzle },
  56: { label: "Namrzající mrholení", icon: CloudDrizzle },
  57: { label: "Silné namrzající mrholení", icon: CloudDrizzle },
  61: { label: "Slabý déšť", icon: CloudRain },
  63: { label: "Déšť", icon: CloudRain },
  65: { label: "Silný déšť", icon: CloudRain },
  66: { label: "Namrzající déšť", icon: CloudRain },
  67: { label: "Silný namrzající déšť", icon: CloudRain },
  71: { label: "Slabé sněžení", icon: CloudSnow },
  73: { label: "Sněžení", icon: CloudSnow },
  75: { label: "Silné sněžení", icon: CloudSnow },
  77: { label: "Sněhová zrna", icon: Snowflake },
  80: { label: "Slabé přeháňky", icon: CloudRain },
  81: { label: "Přeháňky", icon: CloudRain },
  82: { label: "Silné přeháňky", icon: CloudRain },
  85: { label: "Sněhové přeháňky", icon: CloudSnow },
  86: { label: "Silné sněhové přeháňky", icon: CloudSnow },
  95: { label: "Bouřka", icon: CloudLightning },
  96: { label: "Bouřka s krupobitím", icon: CloudLightning },
  99: { label: "Silná bouřka s krupobitím", icon: CloudLightning },
};

export function getWeatherMeta(code: number | null | undefined, isDay = true): WeatherMeta {
  if (code == null || !WEATHER_CODES[code]) {
    return { label: "Neznámý stav", icon: Cloud };
  }
  const meta = WEATHER_CODES[code];
  if (!isDay && meta.night) return { ...meta, icon: meta.night };
  return meta;
}
