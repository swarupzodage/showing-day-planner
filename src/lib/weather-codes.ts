export type WeatherCategory =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'freezing'
  | 'snow'
  | 'storm';

export interface WeatherCodeInfo {
  code: number;
  label: string;
  category: WeatherCategory;
  severity: number; // 0 (clear) to 5 (severe storm/freezing rain)
  isPrecipitation: boolean;
  isFrozen: boolean;
  isSevere: boolean;
}

const WEATHER_CODE_TABLE: Record<number, Omit<WeatherCodeInfo, 'code'>> = {
  0: {
    label: 'Clear sky',
    category: 'clear',
    severity: 0,
    isPrecipitation: false,
    isFrozen: false,
    isSevere: false,
  },
  1: {
    label: 'Mainly clear',
    category: 'clear',
    severity: 0,
    isPrecipitation: false,
    isFrozen: false,
    isSevere: false,
  },
  2: {
    label: 'Partly cloudy',
    category: 'partly-cloudy',
    severity: 1,
    isPrecipitation: false,
    isFrozen: false,
    isSevere: false,
  },
  3: {
    label: 'Overcast',
    category: 'cloudy',
    severity: 1,
    isPrecipitation: false,
    isFrozen: false,
    isSevere: false,
  },
  45: {
    label: 'Foggy',
    category: 'fog',
    severity: 2,
    isPrecipitation: false,
    isFrozen: false,
    isSevere: false,
  },
  48: {
    label: 'Freezing fog',
    category: 'fog',
    severity: 3,
    isPrecipitation: false,
    isFrozen: true,
    isSevere: false,
  },
  51: {
    label: 'Light drizzle',
    category: 'drizzle',
    severity: 2,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: false,
  },
  53: {
    label: 'Moderate drizzle',
    category: 'drizzle',
    severity: 3,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: false,
  },
  55: {
    label: 'Dense drizzle',
    category: 'drizzle',
    severity: 3,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: false,
  },
  56: {
    label: 'Light freezing drizzle',
    category: 'freezing',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
  57: {
    label: 'Dense freezing drizzle',
    category: 'freezing',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
  61: {
    label: 'Light rain',
    category: 'rain',
    severity: 3,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: false,
  },
  63: {
    label: 'Moderate rain',
    category: 'rain',
    severity: 4,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: false,
  },
  65: {
    label: 'Heavy rain',
    category: 'rain',
    severity: 5,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: true,
  },
  66: {
    label: 'Light freezing rain',
    category: 'freezing',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
  67: {
    label: 'Heavy freezing rain',
    category: 'freezing',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
  71: {
    label: 'Light snow',
    category: 'snow',
    severity: 3,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: false,
  },
  73: {
    label: 'Moderate snow',
    category: 'snow',
    severity: 4,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: false,
  },
  75: {
    label: 'Heavy snow',
    category: 'snow',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
  77: {
    label: 'Snow grains',
    category: 'snow',
    severity: 3,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: false,
  },
  80: {
    label: 'Light rain showers',
    category: 'rain',
    severity: 3,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: false,
  },
  81: {
    label: 'Moderate rain showers',
    category: 'rain',
    severity: 4,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: false,
  },
  82: {
    label: 'Heavy rain showers',
    category: 'rain',
    severity: 5,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: true,
  },
  85: {
    label: 'Light snow showers',
    category: 'snow',
    severity: 4,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: false,
  },
  86: {
    label: 'Heavy snow showers',
    category: 'snow',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
  95: {
    label: 'Thunderstorm',
    category: 'storm',
    severity: 5,
    isPrecipitation: true,
    isFrozen: false,
    isSevere: true,
  },
  96: {
    label: 'Thunderstorm with hail',
    category: 'storm',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
  99: {
    label: 'Severe thunderstorm with hail',
    category: 'storm',
    severity: 5,
    isPrecipitation: true,
    isFrozen: true,
    isSevere: true,
  },
};

export function getWeatherCodeInfo(code: number): WeatherCodeInfo {
  const entry = WEATHER_CODE_TABLE[code];
  if (entry) {
    return { code, ...entry };
  }
  return {
    code,
    label: 'Variable skies',
    category: 'partly-cloudy',
    severity: 1,
    isPrecipitation: false,
    isFrozen: false,
    isSevere: false,
  };
}
