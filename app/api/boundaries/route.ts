import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { officeId, geojson } = (body ?? {}) as {
    officeId?: unknown;
    geojson?: GeoJSON.Feature<GeoJSON.Polygon>;
  };

  if (typeof officeId !== 'number' || !Number.isInteger(officeId)) {
    return NextResponse.json({ error: 'Invalid officeId' }, { status: 400 });
  }

  const db = getDb();
  const office = db.prepare('SELECT id FROM offices WHERE id = ?').get(officeId);
  if (!office) {
    return NextResponse.json({ error: 'Invalid officeId' }, { status: 400 });
  }

  if (!geojson || geojson.geometry?.type !== 'Polygon') {
    return NextResponse.json({ error: 'geojson must be a Polygon Feature' }, { status: 400 });
  }

  const upsert = db.transaction((id: number, gj: string) => {
    db.prepare(
      `INSERT INTO boundaries (office_id, geojson, created_at, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT(office_id) DO UPDATE SET
         geojson = excluded.geojson,
         updated_at = CURRENT_TIMESTAMP`,
    ).run(id, gj);
  });

  upsert(officeId, JSON.stringify(geojson));

  return NextResponse.json({ success: true, officeId });
}
