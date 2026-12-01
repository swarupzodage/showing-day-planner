import { NextRequest, NextResponse } from 'next/server';
import { createSavedShowing, listUpcomingShowings } from '@/lib/showings-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const result = await listUpcomingShowings();
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load saved showings.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { error: 'Request body must be a JSON object.' },
      { status: 400 }
    );
  }

  const payload = body as Record<string, unknown>;
  const result = await createSavedShowing({
    property_address: payload.property_address,
    city: payload.city,
    date: payload.date,
    time_slot: payload.time_slot,
    agent_name: payload.agent_name,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ showing: result.showing }, { status: 201 });
}
