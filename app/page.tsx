'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import AssignDialog from '@/components/AssignDialog';
import type { OfficeWithBoundary } from '@/types';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

export default function Page() {
  const [offices, setOffices] = useState<OfficeWithBoundary[]>([]);
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [pendingPolygon, setPendingPolygon] =
    useState<GeoJSON.Feature<GeoJSON.Polygon> | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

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

  const handlePolygonComplete = useCallback(
    (feature: GeoJSON.Feature<GeoJSON.Polygon>) => {
      setPendingPolygon(feature);
      setDialogOpen(true);
      // Drawing stays enabled so the shape remains visible behind the dialog.
    },
    [],
  );

  const handleToggleDraw = useCallback(() => {
    setDrawingEnabled((v) => !v);
  }, []);

  const handleCancel = useCallback(() => {
    setDialogOpen(false);
    setPendingPolygon(null);
    setDrawingEnabled(false);
  }, []);

  const handleConfirm = useCallback(
    async (officeId: number) => {
      const res = await fetch('/api/boundaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officeId, geojson: pendingPolygon }),
      });
      if (!res.ok) {
        throw new Error('save failed');
      }
      setDialogOpen(false);
      setPendingPolygon(null);
      setDrawingEnabled(false);
      await fetchOffices();
      setRefreshKey((k) => k + 1);
    },
    [pendingPolygon, fetchOffices],
  );

  const toggleLabel = drawingEnabled ? 'Cancel Drawing' : 'Draw Boundary';
  const toggleClass = useMemo(() => {
    const base =
      'px-4 py-1.5 rounded text-sm font-medium text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
    return drawingEnabled
      ? `${base} bg-red-600 hover:bg-red-700`
      : `${base} bg-blue-600 hover:bg-blue-700`;
  }, [drawingEnabled]);

  return (
    <main className="flex flex-col h-screen">
      <header className="h-[52px] shrink-0 flex items-center justify-between px-4 border-b border-gray-200 bg-white">
        <h1 className="text-base font-semibold text-gray-800">Geo Boundary POC</h1>
        <button
          className={toggleClass}
          onClick={handleToggleDraw}
          disabled={!mapReady || dialogOpen}
        >
          {toggleLabel}
        </button>
      </header>

      {loadError && (
        <div className="bg-red-50 text-red-700 text-sm px-4 py-2 border-b border-red-200">
          Failed to load office data. Refresh to try again.
        </div>
      )}

      <div className="relative flex-1">
        <MapView
          drawingEnabled={drawingEnabled}
          onPolygonComplete={handlePolygonComplete}
          onReady={() => setMapReady(true)}
          refreshKey={refreshKey}
        />
      </div>

      {dialogOpen && pendingPolygon && (
        <AssignDialog
          polygon={pendingPolygon}
          offices={offices}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </main>
  );
}
