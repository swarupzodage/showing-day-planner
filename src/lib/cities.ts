export const GTA_CITIES = [
  'Toronto',
  'Mississauga',
  'Brampton',
  'Vaughan',
  'Oakville',
  'Milton',
] as const;

export type GtaCity = (typeof GTA_CITIES)[number];

export interface CityConfig {
  name: GtaCity;
  region: string;
  latitude: number;
  longitude: number;
}

export const CITY_CONFIGS: Record<GtaCity, CityConfig> = {
  Toronto: {
    name: 'Toronto',
    region: 'City of Toronto',
    latitude: 43.6532,
    longitude: -79.3832,
  },
  Mississauga: {
    name: 'Mississauga',
    region: 'Peel Region',
    latitude: 43.589,
    longitude: -79.6441,
  },
  Brampton: {
    name: 'Brampton',
    region: 'Peel Region',
    latitude: 43.7315,
    longitude: -79.7624,
  },
  Vaughan: {
    name: 'Vaughan',
    region: 'York Region',
    latitude: 43.8361,
    longitude: -79.4983,
  },
  Oakville: {
    name: 'Oakville',
    region: 'Halton Region',
    latitude: 43.4675,
    longitude: -79.6877,
  },
  Milton: {
    name: 'Milton',
    region: 'Halton Region',
    latitude: 43.5183,
    longitude: -79.8774,
  },
};

export const DEFAULT_CITY: GtaCity = 'Toronto';

export function isValidGtaCity(value: unknown): value is GtaCity {
  return typeof value === 'string' && (GTA_CITIES as readonly string[]).includes(value);
}

export function getCityConfig(city: GtaCity): CityConfig {
  return CITY_CONFIGS[city];
}
