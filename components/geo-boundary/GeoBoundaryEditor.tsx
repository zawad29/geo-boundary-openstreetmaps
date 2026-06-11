'use client';

import { useCallback, useMemo, useState } from 'react';
import MapCanvas from './MapCanvas';
import AssignDialog from './AssignDialog';
import IdentifyDialog from './IdentifyDialog';
import { pointInPolygon } from './geo';
import type { GeoBoundaryEditorProps, OfficeWithBoundary } from './types';

interface QueryResult {
  lng: number;
  lat: number;
  matches: OfficeWithBoundary[];
}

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
  const [queryEnabled, setQueryEnabled] = useState(false);
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);

  const handlePolygonComplete = useCallback(
    (feature: GeoJSON.Feature<GeoJSON.Polygon>) => {
      setPendingPolygon(feature);
      setDialogOpen(true);
      // Drawing stays enabled so the shape remains visible behind the dialog.
    },
    [],
  );

  // Modes are mutually exclusive — enabling one disables the other.
  const handleToggleDraw = useCallback(() => {
    setDrawingEnabled((v) => !v);
    setQueryEnabled(false);
  }, []);

  const handleToggleQuery = useCallback(() => {
    setQueryEnabled((v) => !v);
    setDrawingEnabled(false);
  }, []);

  const handleMapClick = useCallback(
    ({ lng, lat }: { lng: number; lat: number }) => {
      const matches = offices.filter(
        (o) => o.boundary && pointInPolygon(lng, lat, o.boundary),
      );
      setQueryResult({ lng, lat, matches });
    },
    [offices],
  );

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

  const BTN_BASE =
    'px-4 py-1.5 rounded text-sm font-medium text-white shadow transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
  const drawClass = useMemo(
    () =>
      drawingEnabled
        ? `${BTN_BASE} bg-red-600 hover:bg-red-700`
        : `${BTN_BASE} bg-blue-600 hover:bg-blue-700`,
    [drawingEnabled],
  );
  // Icon + label button: selected = filled emerald, deselected = plain white.
  const queryClass = useMemo(() => {
    const base =
      'h-9 px-3 inline-flex items-center gap-1.5 rounded text-sm font-medium shadow transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
    return queryEnabled
      ? `${base} bg-emerald-600 text-white ring-2 ring-emerald-300 hover:bg-emerald-700`
      : `${base} bg-white text-gray-700 border border-gray-300 hover:bg-gray-50`;
  }, [queryEnabled]);

  return (
    <div className={`relative ${className ?? ''}`}>
      <MapCanvas
        offices={offices}
        drawingEnabled={drawingEnabled}
        onPolygonComplete={handlePolygonComplete}
        onReady={() => setMapReady(true)}
        queryEnabled={queryEnabled}
        onMapClick={handleMapClick}
        center={center}
        zoom={zoom}
        mapStyle={mapStyle}
      />

      {showToolbar && (
        <div className="absolute top-3 right-3 z-10 flex gap-2">
          <button
            className={queryClass}
            onClick={handleToggleQuery}
            disabled={!mapReady || dialogOpen}
            title={queryEnabled ? 'Cancel find office' : 'Find office at a point'}
            aria-label="Find office at a point"
            aria-pressed={queryEnabled}
          >
            {/* crosshair / target ("shooter point") icon */}
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="7" />
              <line x1="12" y1="1" x2="12" y2="5" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="1" y1="12" x2="5" y2="12" />
              <line x1="19" y1="12" x2="23" y2="12" />
              <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
            </svg>
            <span>{queryEnabled ? 'Cancel' : 'Find Office'}</span>
          </button>
          <button
            className={drawClass}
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

      {queryResult && (
        <IdentifyDialog
          lng={queryResult.lng}
          lat={queryResult.lat}
          matches={queryResult.matches}
          onClose={() => setQueryResult(null)}
        />
      )}
    </div>
  );
}
