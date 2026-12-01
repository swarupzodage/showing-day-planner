import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Snowflake,
  Sun,
} from 'lucide-react';
import type { WeatherCategory } from '@/lib/weather-codes';

interface WeatherIconProps {
  category: WeatherCategory;
  className?: string;
}

export function WeatherIcon({ category, className = 'h-5 w-5' }: WeatherIconProps) {
  switch (category) {
    case 'clear':
      return <Sun className={`${className} text-amber-500`} aria-hidden="true" />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-amber-500`} aria-hidden="true" />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-500`} aria-hidden="true" />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-400`} aria-hidden="true" />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-600`} aria-hidden="true" />;
    case 'rain':
      return <CloudRain className={`${className} text-blue-600`} aria-hidden="true" />;
    case 'freezing':
      return <Snowflake className={`${className} text-cyan-600`} aria-hidden="true" />;
    case 'snow':
      return <CloudSnow className={`${className} text-sky-500`} aria-hidden="true" />;
    case 'storm':
      return <CloudLightning className={`${className} text-rose-600`} aria-hidden="true" />;
    default:
      return <CloudSun className={`${className} text-amber-500`} aria-hidden="true" />;
  }
}
