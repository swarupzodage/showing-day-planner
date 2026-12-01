import { NextRequest, NextResponse } from 'next/server';
import { deleteSavedShowing } from '@/lib/showings-service';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await deleteSavedShowing(id);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ deleted: true }, { status: 200 });
}
