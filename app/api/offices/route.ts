import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { OfficeWithBoundary } from '@/types';

export const dynamic = 'force-dynamic';

interface Row {
  id: number;
  name: string;
  geojson: string | null;
}

export async function GET() {
  const rows = getDb()
    .prepare(
      `SELECT o.id, o.name, b.geojson
       FROM offices o
       LEFT JOIN boundaries b ON b.office_id = o.id
       ORDER BY o.id`,
    )
    .all() as Row[];

  const result: OfficeWithBoundary[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    boundary: r.geojson ? JSON.parse(r.geojson) : null,
  }));

  return NextResponse.json(result);
}
