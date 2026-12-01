import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_CITY, GTA_CITIES, isValidGtaCity } from '@/lib/cities';
import { getCityWeather } from '@/lib/weather-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const rawCity = searchParams.get('city') ?? DEFAULT_CITY;
  const forceRefresh = searchParams.get('refresh') === 'true';

  if (!isValidGtaCity(rawCity)) {
    return NextResponse.json(
      {
        error: `Unsupported city "${rawCity}". Choose one of: ${GTA_CITIES.join(', ')}.`,
      },
      { status: 400 }
    );
  }

  const result = await getCityWeather(rawCity, { forceRefresh });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 503 });
  }

  return NextResponse.json(result.data, { status: 200 });
}
