# Guide: Draw + Assign Polygon Boundaries (GeoJSON) on OpenStreetMap in Next.js

## Context

Next.js app with an OpenStreetMap view. Goal: under an entity selection, the user
**draws a polygon boundary**, the app **extracts the GeoJSON**, and hands it to the
backend for assignment. Persistence and entity state are out of scope — this guide
covers only **draw → GeoJSON out** (plus optional render-back and point-in-polygon).

Stack: **MapLibre GL + Mapbox GL Draw**. Scope: **single polygon per entity**.

Self-contained — implementable from this document alone. Sections 4–7 are
copy-paste.

---

## 1. Libraries

```bash
npm install maplibre-gl @mapbox/mapbox-gl-draw
npm install -D @types/geojson
# only if you also want point-in-polygon "which entity owns this point":
npm install @turf/boolean-point-in-polygon @turf/helpers
```

| Lib | Role | Tested version |
|-----|------|----------------|
| `maplibre-gl` | OSM raster renderer (WebGL) | `^4.5.0` |
| `@mapbox/mapbox-gl-draw` | Polygon drawing UI/tools | `^1.4.3` |
| `@types/geojson` | `GeoJSON.Feature<Polygon>` types | `^7946.0.14` |
| `@turf/*` | optional point-in-polygon | `^7.1.0` |

> Already running **Leaflet**? Concepts are identical — swap to `leaflet` +
> `leaflet-draw`; the GeoJSON extraction line becomes `layer.toGeoJSON()` inside the
> `draw:created` event. Assign flow and stored-data shape are unchanged. Don't run two
> map engines in one app.

---

## 2. The flow (what produces the GeoJSON)

```
entity selected
   │
   ▼
user clicks "Draw"  ──►  MapboxDraw.changeMode('draw_polygon')
   │
   ▼
user clicks vertices, double-click closes
   │
   ▼
map fires  'draw.create'  event
   │
   ▼  e.features[0]  ← THIS IS YOUR GeoJSON Feature<Polygon>
   │
   ▼
hand feature + entityId to your callback → your backend
```

The single line that gets GeoJSON out:

```ts
map.on('draw.create', (e) => {
  const feature = e.features[0]; // GeoJSON.Feature<GeoJSON.Polygon>
  onPolygonComplete(feature);    // ← your app takes it from here
});
```

`feature` is standard GeoJSON, ready to `JSON.stringify` and POST:

```json
{
  "type": "Feature",
  "properties": {},
  "geometry": {
    "type": "Polygon",
    "coordinates": [[[lng,lat],[lng,lat],[lng,lat],[lng,lat]]]
  }
}
```

Coordinates are `[longitude, latitude]` (GeoJSON order — NOT lat,lng). First and
last point are identical (closed ring).

---

## 3. SSR setup (Next.js — critical)

MapLibre needs `window`/WebGL → browser only. Load behind `next/dynamic` with
`ssr: false`.

**`app/<your-page>/page.tsx`**
```tsx
'use client';
import dynamic from 'next/dynamic';

const BoundaryMap = dynamic(() => import('@/components/BoundaryMap'), {
  ssr: false,
});

export default function Page() {
  return (
    <BoundaryMap
      selectedEntityId={42}
      onAssign={async (entityId, geojson) => {
        await fetch('/api/boundaries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entityId, geojson }),
        });
      }}
    />
  );
}
```

**CSS — import once** (e.g. `app/layout.tsx` or a global css):
```css
@import 'maplibre-gl/dist/maplibre-gl.css';
@import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';

/* crosshair while drawing */
.maplibregl-canvas-container.drawing,
.maplibregl-canvas-container.drawing .maplibregl-canvas { cursor: crosshair !important; }
```

---

## 4. Map component (OSM tiles + draw control)

**`components/BoundaryMap.tsx`**
```tsx
'use client';
import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import MapboxDraw from '@mapbox/mapbox-gl-draw';

// --- OSM raster style (no API key needed) ---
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

// Mapbox-GL-Draw was built for Mapbox GL; remap its control CSS classes to MapLibre.
const c = MapboxDraw.constants.classes as Record<string, string>;
c.CONTROL_BASE = 'maplibregl-ctrl';
c.CONTROL_PREFIX = 'maplibregl-ctrl-';
c.CONTROL_GROUP = 'maplibregl-ctrl-group';

type Props = {
  selectedEntityId: number | null;
  onAssign: (entityId: number, geojson: GeoJSON.Feature<GeoJSON.Polygon>) => Promise<void>;
  center?: [number, number];
  zoom?: number;
};

export default function BoundaryMap({
  selectedEntityId,
  onAssign,
  center = [90.4, 23.8], // [lng, lat]
  zoom = 11,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const drawRef = useRef<MapboxDraw | null>(null);
  const [drawing, setDrawing] = useState(false);

  // init map + draw once
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_STYLE,
      center,
      zoom,
    });
    mapRef.current = map;

    const draw = new MapboxDraw({
      displayControlsDefault: false, // we drive modes from our own buttons
      controls: {},
    });
    drawRef.current = draw;
    map.addControl(draw as unknown as maplibregl.IControl);

    const handleCreate = (e: { features: GeoJSON.Feature[] }) => {
      const feature = e.features[0] as GeoJSON.Feature<GeoJSON.Polygon>;
      // *** GeoJSON extracted here ***
      if (selectedEntityId != null) {
        onAssign(selectedEntityId, feature).catch(console.error);
      }
      // remove from draw layer; your app re-renders the saved boundary itself
      if (feature.id != null) draw.delete(String(feature.id));
      setDrawing(false);
    };
    map.on('draw.create', handleCreate);

    return () => {
      map.off('draw.create', handleCreate);
      map.remove();
      mapRef.current = null;
      drawRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // toggle draw mode
  useEffect(() => {
    const draw = drawRef.current;
    const map = mapRef.current;
    if (!draw || !map) return;
    if (drawing) {
      draw.changeMode('draw_polygon');
      map.getCanvasContainer().classList.add('drawing');
    } else {
      draw.changeMode('simple_select');
      map.getCanvasContainer().classList.remove('drawing');
    }
  }, [drawing]);

  return (
    <div style={{ position: 'relative', height: 500 }}>
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />
      <button
        onClick={() => setDrawing((d) => !d)}
        disabled={selectedEntityId == null}
        style={{ position: 'absolute', top: 10, left: 10, zIndex: 1 }}
      >
        {drawing ? 'Cancel' : 'Draw boundary'}
      </button>
    </div>
  );
}
```

That is the **complete minimum** for "draw a polygon under a selected entity and get
the GeoJSON out." Everything below is optional polish.

---

## 5. (Optional) Confirm dialog before assign

If you want the user to review/confirm instead of auto-assigning on `draw.create`:
store the feature in state, open a modal, and call `onAssign` on confirm:

```tsx
const [pending, setPending] = useState<GeoJSON.Feature<GeoJSON.Polygon> | null>(null);

// in handleCreate, replace the onAssign call with:
setPending(feature);

// modal "Confirm" button:
async function confirm() {
  if (pending && selectedEntityId != null) {
    await onAssign(selectedEntityId, pending);
    setPending(null);
  }
}
```

---

## 6. (Optional) Render existing/stored boundaries back on the map

When your backend returns saved boundaries, push them as a GeoJSON source. Add once
on map `load`, then `setData` whenever the data changes:

```ts
map.on('load', () => {
  map.addSource('boundaries', { type: 'geojson', data: toFeatureCollection(entities) });
  map.addLayer({ id: 'b-fill', type: 'fill', source: 'boundaries',
    paint: { 'fill-color': 'rgba(59,130,246,0.2)' } });
  map.addLayer({ id: 'b-line', type: 'line', source: 'boundaries',
    paint: { 'line-color': '#3B82F6', 'line-width': 2 } });
});

// later, when entities change:
const src = map.getSource('boundaries') as maplibregl.GeoJSONSource;
src?.setData(toFeatureCollection(entities));

function toFeatureCollection(entities): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: entities
      .filter((e) => e.boundary)
      .map((e) => ({ ...e.boundary, properties: { ...e.boundary.properties, id: e.id, name: e.name } })),
  };
}
```

Store/send the feature as a JSON string; rebuild with `JSON.parse` on read.

---

## 7. (Optional) Which entity owns a clicked point (Turf)

```ts
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point } from '@turf/helpers';

map.on('click', (e) => {
  const hit = entities.filter(
    (en) => en.boundary && booleanPointInPolygon(point([e.lngLat.lng, e.lngLat.lat]), en.boundary),
  );
  console.log('point belongs to:', hit.map((h) => h.name));
});
```

---

## 7b. If using Leaflet instead (only the differences)

Same flow, same stored GeoJSON. Only these change vs the MapLibre version above.

**Libraries**
```bash
npm install leaflet leaflet-draw
npm install -D @types/leaflet @types/leaflet-draw
```

**CSS imports**
```css
@import 'leaflet/dist/leaflet.css';
@import 'leaflet-draw/dist/leaflet.draw.css';
```

**SSR** — same rule: still load behind `next/dynamic({ ssr: false })` (Leaflet needs
`window`).

**Map + OSM tiles** (replaces the MapLibre `new maplibregl.Map` + OSM_STYLE):
```ts
import L from 'leaflet';
import 'leaflet-draw';

const map = L.map(containerRef.current).setView([23.8, 90.4], 11); // [lat, lng]!
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors',
}).addTo(map);
```

**Draw control + extraction** (replaces MapboxDraw + `draw.create`):
```ts
const drawnItems = new L.FeatureGroup().addTo(map);
const drawControl = new L.Control.Draw({
  draw: { polygon: true, marker: false, circle: false, rectangle: false,
          polyline: false, circlemarker: false },
  edit: { featureGroup: drawnItems },
});
map.addControl(drawControl);

// start drawing on your button: new L.Draw.Polygon(map).enable();

map.on(L.Draw.Event.CREATED, (e: any) => {
  const feature = e.layer.toGeoJSON() as GeoJSON.Feature<GeoJSON.Polygon>;
  // *** GeoJSON extracted here — identical shape to MapLibre version ***
  onAssign(selectedEntityId, feature);
  // don't add the draw layer; your app re-renders the saved boundary itself
});
```

**Render stored boundaries back** (replaces the `addSource`/`setData` block):
```ts
const layer = L.geoJSON(toFeatureCollection(entities), {
  style: { color: '#3B82F6', weight: 2, fillOpacity: 0.2 },
}).addTo(map);
// on data change: layer.clearLayers(); layer.addData(toFeatureCollection(entities));
```

**Point-in-polygon** — Turf section 7 works unchanged (Leaflet click gives
`e.latlng.lng` / `e.latlng.lat`).

**Key trap**: Leaflet APIs take `[lat, lng]` (setView, latlng), but `toGeoJSON()`
output is still standard `[lng, lat]`. Don't double-swap — store exactly what
`toGeoJSON()` gives.

---

## 8. Gotchas

- **Coord order**: GeoJSON is `[lng, lat]`. MapLibre `center`/`LngLat` also `[lng,lat]`.
  Easy to flip vs Leaflet's `[lat,lng]`.
- **Draw classes**: the `MapboxDraw.constants.classes` remap (sec 4) is required or the
  draw control toolbar styling breaks under MapLibre.
- **One polygon per entity**: `draw.deleteAll()` / set `drawing=false` after create so a
  second draw replaces rather than stacks. Backend should upsert by entityId.
- **OSM tile policy**: `tile.openstreetmap.org` is fine for dev/low traffic. For
  production move to a tile provider (MapTiler, Stadia, self-host) — OSMF usage policy
  forbids heavy app use of their public tiles.
- **Custom draw styles**: if you theme the draw shapes, MapLibre 4 needs `line-dasharray`
  as `['literal', [0.2, 2]]` (not a bare array) or style validation throws.

---

## Verification

1. `npm run dev`, open the page.
2. Select an entity → "Draw boundary" enables.
3. Click ≥3 points, double-click to close.
4. Confirm your `onAssign` fires with a `Feature<Polygon>` (log it / check Network POST
   body — coords closed, `[lng,lat]` order).
5. Reload → stored boundary re-renders (if section 6 wired).
6. (Optional) Click inside a polygon → point-in-polygon returns the right entity.
