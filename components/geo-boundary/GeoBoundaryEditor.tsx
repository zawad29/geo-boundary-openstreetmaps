'use client';

import { useCallback, useMemo, useState } from 'react';
import MapCanvas from './MapCanvas';
import AssignDialog from './AssignDialog';
import type { GeoBoundaryEditorProps } from './types';

/**
 * Self-contained map → draw polygon → assign-to-office feature.
 *
 * Fully controlled: it never fetches or persists. The host supplies `offices`
 * and an `onAssign` callback; after a successful assign the host updates its
 * own `offices` array and the map re-renders.
 *
 * NOTE: imports maplibre-gl, which is browser-only. Render this behind
 * `next/dynamic(..., { ssr: false })` (see README).
 */
export default function GeoBoundaryEditor({
  offices,
  onAssign,
  center,
  zoom,
  mapStyle,
  showToolbar = true,
  className,
}: GeoBoundaryEditorProps) {
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [pendingPolygon, setPendingPolygon] =
    useState<GeoJSON.Feature<GeoJSON.Polygon> | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const handlePolygonComplete = useCallback(
    (feature: GeoJSON.Feature<GeoJSON.Polygon>) => {
      setPendingPolygon(feature);
      setDialogOpen(true);
      // Drawing stays enabled so the shape remains visible behind the dialog.
    },
    [],
  );

  const handleToggleDraw = useCallback(() => setDrawingEnabled((v) => !v), []);

  const handleCancel = useCallback(() => {
    setDialogOpen(false);
    setPendingPolygon(null);
    setDrawingEnabled(false);
  }, []);

  const handleConfirm = useCallback(
    async (officeId: number) => {
      if (!pendingPolygon) return;
      // Lets AssignDialog surface the inline error if the host rejects.
      await onAssign(officeId, pendingPolygon);
      setDialogOpen(false);
      setPendingPolygon(null);
      setDrawingEnabled(false);
    },
    [pendingPolygon, onAssign],
  );

  const toggleClass = useMemo(() => {
    const base =
      'px-4 py-1.5 rounded text-sm font-medium text-white shadow transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
    return drawingEnabled
      ? `${base} bg-red-600 hover:bg-red-700`
      : `${base} bg-blue-600 hover:bg-blue-700`;
  }, [drawingEnabled]);

  return (
    <div className={`relative ${className ?? ''}`}>
      <MapCanvas
        offices={offices}
        drawingEnabled={drawingEnabled}
        onPolygonComplete={handlePolygonComplete}
        onReady={() => setMapReady(true)}
        center={center}
        zoom={zoom}
        mapStyle={mapStyle}
      />

      {showToolbar && (
        <div className="absolute top-3 right-3 z-10">
          <button
            className={toggleClass}
            onClick={handleToggleDraw}
            disabled={!mapReady || dialogOpen}
          >
            {drawingEnabled ? 'Cancel Drawing' : 'Draw Boundary'}
          </button>
        </div>
      )}

      {dialogOpen && pendingPolygon && (
        <AssignDialog
          polygon={pendingPolygon}
          offices={offices}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
}
