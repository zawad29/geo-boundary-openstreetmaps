'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import DrawControl from './DrawControl';
import type { OfficeWithBoundary } from './types';

const SOURCE_ID = 'boundaries-source';
const FILL_LAYER = 'boundaries-fill';
const LINE_LAYER = 'boundaries-line';
const LABEL_LAYER = 'boundaries-labels';

export const DEFAULT_CENTER: [number, number] = [90.3563, 23.8103]; // Dhaka
export const DEFAULT_ZOOM = 11;

export const DEFAULT_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

interface Props {
  offices: OfficeWithBoundary[];
  drawingEnabled: boolean;
  onPolygonComplete: (feature: GeoJSON.Feature<GeoJSON.Polygon>) => void;
  onReady: () => void;
  queryEnabled?: boolean;
  onMapClick?: (lngLat: { lng: number; lat: number }) => void;
  center?: [number, number];
  zoom?: number;
  mapStyle?: maplibregl.StyleSpecification | string;
}

/** Build a FeatureCollection of assigned boundaries from host-provided offices. */
function toFeatureCollection(offices: OfficeWithBoundary[]): GeoJSON.FeatureCollection {
  const features = offices
    .filter((o) => o.boundary)
    .map((o) => ({
      ...(o.boundary as GeoJSON.Feature<GeoJSON.Polygon>),
      properties: {
        ...(o.boundary!.properties ?? {}),
        officeId: o.id,
        name: o.name,
      },
    }));
  return { type: 'FeatureCollection', features };
}

/** MapLibre canvas: renders office boundaries + hosts the polygon draw tool. */
export default function MapCanvas({
  offices,
  drawingEnabled,
  onPolygonComplete,
  onReady,
  queryEnabled = false,
  onMapClick,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  mapStyle = DEFAULT_STYLE,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const officesRef = useRef(offices);
  officesRef.current = offices;
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const [loaded, setLoaded] = useState(false);

  // Init map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: mapStyle,
      center,
      zoom,
      // attributionControl defaults on → shows "© OpenStreetMap contributors"
    });
    mapRef.current = map;

    map.on('load', () => {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: toFeatureCollection(officesRef.current),
      });

      map.addLayer({
        id: FILL_LAYER,
        type: 'fill',
        source: SOURCE_ID,
        paint: { 'fill-color': 'rgba(59, 130, 246, 0.2)' },
      });
      map.addLayer({
        id: LINE_LAYER,
        type: 'line',
        source: SOURCE_ID,
        paint: { 'line-color': '#3B82F6', 'line-width': 2 },
      });
      map.addLayer({
        id: LABEL_LAYER,
        type: 'symbol',
        source: SOURCE_ID,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 13,
          'text-font': ['Open Sans Regular'],
        },
        paint: {
          'text-color': '#1e3a8a',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5,
        },
      });

      setLoaded(true);
      onReady();
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // Init-once: style/center/zoom are initial values; later changes are ignored
    // by design (host can remount via `key` to re-init).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render boundaries in place whenever the offices prop changes.
  useEffect(() => {
    if (!loaded || !mapRef.current) return;
    const src = mapRef.current.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    src?.setData(toFeatureCollection(offices));
  }, [offices, loaded]);

  // Identify mode: map click reports the clicked coordinate; cursor = crosshair.
  useEffect(() => {
    if (!loaded || !mapRef.current || !queryEnabled) return;
    const map = mapRef.current;
    const handleClick = (e: maplibregl.MapMouseEvent) => {
      clickRef.current?.({ lng: e.lngLat.lng, lat: e.lngLat.lat });
    };
    map.on('click', handleClick);
    map.getCanvas().style.cursor = 'crosshair';
    return () => {
      map.off('click', handleClick);
      map.getCanvas().style.cursor = '';
    };
  }, [queryEnabled, loaded]);

  return (
    <div ref={containerRef} className="h-full w-full">
      {loaded && mapRef.current && (
        <DrawControl
          map={mapRef.current}
          drawingEnabled={drawingEnabled}
          onPolygonComplete={onPolygonComplete}
        />
      )}
    </div>
  );
}
