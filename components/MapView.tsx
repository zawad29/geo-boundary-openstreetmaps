'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import DrawControl from './DrawControl';
import type { OfficeWithBoundary } from '@/types';

const SOURCE_ID = 'boundaries-source';
const FILL_LAYER = 'boundaries-fill';
const LINE_LAYER = 'boundaries-line';
const LABEL_LAYER = 'boundaries-labels';

const DHAKA: [number, number] = [90.3563, 23.8103];

interface Props {
  drawingEnabled: boolean;
  onPolygonComplete: (feature: GeoJSON.Feature<GeoJSON.Polygon>) => void;
  onReady: () => void;
  refreshKey: number;
}

const OSM_STYLE: maplibregl.StyleSpecification = {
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

async function fetchFeatureCollection(): Promise<GeoJSON.FeatureCollection> {
  const res = await fetch('/api/offices');
  if (!res.ok) throw new Error('failed to load offices');
  const offices: OfficeWithBoundary[] = await res.json();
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

export default function MapView({
  drawingEnabled,
  onPolygonComplete,
  onReady,
  refreshKey,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Init map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center: DHAKA,
      zoom: 11,
      // attributionControl defaults on → shows "© OpenStreetMap contributors"
    });
    mapRef.current = map;

    map.on('load', async () => {
      const data = await fetchFeatureCollection().catch(
        () => ({ type: 'FeatureCollection', features: [] }) as GeoJSON.FeatureCollection,
      );

      map.addSource(SOURCE_ID, { type: 'geojson', data });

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-fetch + setData when a boundary is saved.
  useEffect(() => {
    if (!loaded || !mapRef.current) return;
    const src = mapRef.current.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    fetchFeatureCollection()
      .then((fc) => src.setData(fc))
      .catch(() => {});
  }, [refreshKey, loaded]);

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
