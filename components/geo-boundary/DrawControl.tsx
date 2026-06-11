'use client';

import { useEffect, useRef } from 'react';
import type maplibregl from 'maplibre-gl';
import MapboxDraw from '@mapbox/mapbox-gl-draw';

// mapbox-gl-draw ships with mapbox-gl class names; remap to maplibre's so the
// control + interactions wire up correctly against a MapLibre map instance.
const drawClasses = MapboxDraw.constants.classes as Record<string, string>;
drawClasses.CONTROL_BASE = 'maplibregl-ctrl';
drawClasses.CONTROL_PREFIX = 'maplibregl-ctrl-';
drawClasses.CONTROL_GROUP = 'maplibregl-ctrl-group';

interface Props {
  map: maplibregl.Map;
  drawingEnabled: boolean;
  onPolygonComplete: (feature: GeoJSON.Feature<GeoJSON.Polygon>) => void;
}

// mapbox-gl-draw's default theme uses `line-dasharray: [0.2, 2]`, which
// maplibre-gl 4's stricter validator reads as an (invalid) expression and
// rejects, aborting map setup. Supply equivalent styles with the dash array
// wrapped in ["literal", ...] so validation passes.
const DRAW_STYLES = [
  {
    id: 'gl-draw-polygon-fill',
    type: 'fill',
    filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
    paint: { 'fill-color': '#3b82f6', 'fill-outline-color': '#3b82f6', 'fill-opacity': 0.1 },
  },
  {
    id: 'gl-draw-polygon-stroke',
    type: 'line',
    filter: ['all', ['==', '$type', 'Polygon'], ['!=', 'mode', 'static']],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#3b82f6', 'line-dasharray': ['literal', [0.2, 2]], 'line-width': 2 },
  },
  {
    id: 'gl-draw-line',
    type: 'line',
    filter: ['all', ['==', '$type', 'LineString'], ['!=', 'mode', 'static']],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#3b82f6', 'line-dasharray': ['literal', [0.2, 2]], 'line-width': 2 },
  },
  {
    id: 'gl-draw-vertex-halo',
    type: 'circle',
    filter: ['all', ['==', 'meta', 'vertex'], ['==', '$type', 'Point'], ['!=', 'mode', 'static']],
    paint: { 'circle-radius': 6, 'circle-color': '#ffffff' },
  },
  {
    id: 'gl-draw-vertex',
    type: 'circle',
    filter: ['all', ['==', 'meta', 'vertex'], ['==', '$type', 'Point'], ['!=', 'mode', 'static']],
    paint: { 'circle-radius': 4, 'circle-color': '#3b82f6' },
  },
  {
    id: 'gl-draw-midpoint',
    type: 'circle',
    filter: ['all', ['==', 'meta', 'midpoint'], ['==', '$type', 'Point']],
    paint: { 'circle-radius': 3, 'circle-color': '#fbb03b' },
  },
  {
    id: 'gl-draw-point',
    type: 'circle',
    filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'feature'], ['!=', 'mode', 'static']],
    paint: { 'circle-radius': 4, 'circle-color': '#3b82f6' },
  },
];

/** Wraps mapbox-gl-draw; emits the finished polygon then clears the draw layer. */
export default function DrawControl({ map, drawingEnabled, onPolygonComplete }: Props) {
  const drawRef = useRef<MapboxDraw | null>(null);
  const cbRef = useRef(onPolygonComplete);
  cbRef.current = onPolygonComplete;

  // Attach the draw control once per map.
  useEffect(() => {
    const draw = new MapboxDraw({
      displayControlsDefault: false,
      controls: {},
      styles: DRAW_STYLES,
    });
    drawRef.current = draw;
    map.addControl(draw as unknown as maplibregl.IControl);

    const handleCreate = (e: { features: GeoJSON.Feature[] }) => {
      const feature = e.features[0] as GeoJSON.Feature<GeoJSON.Polygon>;
      cbRef.current(feature);
      // Remove the draw-layer feature; the saved boundary renders via the main map source.
      if (feature.id != null) draw.delete(String(feature.id));
    };
    map.on('draw.create', handleCreate);

    return () => {
      map.off('draw.create', handleCreate);
      try {
        map.removeControl(draw as unknown as maplibregl.IControl);
      } catch {
        /* map may already be removed */
      }
      drawRef.current = null;
    };
  }, [map]);

  // React to draw toggle.
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw) return;
    const container = map.getCanvasContainer();

    if (drawingEnabled) {
      draw.changeMode('draw_polygon');
      container.classList.add('drawing');
    } else {
      draw.deleteAll();
      draw.changeMode('simple_select');
      container.classList.remove('drawing');
    }
  }, [drawingEnabled, map]);

  return null;
}
