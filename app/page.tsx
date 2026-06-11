'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import type { OfficeWithBoundary } from '@/components/geo-boundary';

// maplibre-gl is browser-only → load the editor with SSR disabled.
const GeoBoundaryEditor = dynamic(
  () => import('@/components/geo-boundary').then((m) => m.GeoBoundaryEditor),
  { ssr: false },
);

export default function Page() {
  const [offices, setOffices] = useState<OfficeWithBoundary[]>([]);
  const [loadError, setLoadError] = useState(false);

  const fetchOffices = useCallback(async () => {
    try {
      const res = await fetch('/api/offices');
      if (!res.ok) throw new Error('bad status');
      setOffices(await res.json());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    fetchOffices();
  }, [fetchOffices]);

  // Host owns persistence. Save, then refresh local state so the map re-renders.
  const handleAssign = useCallback(
    async (officeId: number, geojson: GeoJSON.Feature<GeoJSON.Polygon>) => {
      const res = await fetch('/api/boundaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officeId, geojson }),
      });
      if (!res.ok) throw new Error('save failed');
      await fetchOffices();
    },
    [fetchOffices],
  );

  return (
    <main className="flex flex-col h-screen">
      <header className="h-[52px] shrink-0 flex items-center px-4 border-b border-gray-200 bg-white">
        <h1 className="text-base font-semibold text-gray-800">Geo Boundary POC</h1>
      </header>

      {loadError && (
        <div className="bg-red-50 text-red-700 text-sm px-4 py-2 border-b border-red-200">
          Failed to load office data. Refresh to try again.
        </div>
      )}

      <GeoBoundaryEditor
        offices={offices}
        onAssign={handleAssign}
        className="flex-1"
      />
    </main>
  );
}
