# GeoBoundaryEditor

Drop-in Next.js component for the **map → draw polygon → assign-to-office** flow.

A user draws a polygon on a MapLibre map, then assigns it to one office via a
modal (with an SVG preview and an "overwrite" warning if that office already has
a boundary). The component is **fully controlled**: it never fetches or
persists — you supply the office data and a save callback.

---

## What's in here

| File | Role |
|---|---|
| `GeoBoundaryEditor.tsx` | Top-level component — the only thing you render. Owns draw/query/dialog state. |
| `MapCanvas.tsx` | MapLibre map: renders boundaries, hosts the draw tool + identify clicks. |
| `DrawControl.tsx` | Wraps `@mapbox/mapbox-gl-draw`. |
| `AssignDialog.tsx` | Assign modal. |
| `IdentifyDialog.tsx` | "Which office is at this point?" result modal. |
| `BoundaryPreview.tsx` | Pure SVG polygon preview. |
| `geo.ts` | `pointInPolygon` helper (turf). |
| `types.ts` | Public types. |
| `geo-boundary.css` | Vendor CSS + draw cursor. Import once. |
| `index.ts` | Barrel export. |

The folder imports **only npm packages** — nothing app-specific. Copy the whole
`geo-boundary/` directory into your app's components and it works.

---

## Install

### 1. Dependencies

```bash
npm install maplibre-gl @mapbox/mapbox-gl-draw \
  @turf/boolean-point-in-polygon @turf/helpers
npm install -D @types/mapbox__mapbox-gl-draw @types/geojson
```

Requires **React 18+**, **Next.js (App Router)**, and **Tailwind CSS** in the
host app. Make sure Tailwind's `content` globs include this folder, e.g.:

```ts
// tailwind.config.ts
content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
```

### 2. Import the CSS once

In `app/layout.tsx` (or any always-loaded module):

```ts
import '@/components/geo-boundary/geo-boundary.css';
```

### 3. Render behind `ssr: false`

`maplibre-gl` is browser-only, so load the editor with SSR disabled:

```tsx
import dynamic from 'next/dynamic';

const GeoBoundaryEditor = dynamic(
  () => import('@/components/geo-boundary').then((m) => m.GeoBoundaryEditor),
  { ssr: false },
);
```

---

## Usage

```tsx
'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import type { OfficeWithBoundary } from '@/components/geo-boundary';

const GeoBoundaryEditor = dynamic(
  () => import('@/components/geo-boundary').then((m) => m.GeoBoundaryEditor),
  { ssr: false },
);

export default function Page() {
  const [offices, setOffices] = useState<OfficeWithBoundary[]>([
    { id: 1, name: 'Head Office', boundary: null },
    { id: 2, name: 'Dhaka North', boundary: null },
  ]);

  // Persist however you like, then update local state so the map re-renders.
  async function handleAssign(
    officeId: number,
    geojson: GeoJSON.Feature<GeoJSON.Polygon>,
  ) {
    await fetch('/api/boundaries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ officeId, geojson }),
    });
    setOffices((prev) =>
      prev.map((o) => (o.id === officeId ? { ...o, boundary: geojson } : o)),
    );
    // If you throw/reject here, the dialog shows an inline "failed to save" error.
  }

  return (
    <div className="h-screen">
      <GeoBoundaryEditor
        offices={offices}
        onAssign={handleAssign}
        className="h-full"
      />
    </div>
  );
}
```

> **Sizing:** the editor fills its wrapper. Give it a height via `className`
> (or a sized parent) — e.g. `className="h-full"` inside an `h-screen` parent,
> or `className="h-[600px]"`.

---

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `offices` | `OfficeWithBoundary[]` | — (required) | Rendered on the map + listed in the dialog. |
| `onAssign` | `(officeId, geojson) => Promise<void>` | — (required) | Called on confirm. Reject to show the inline error. |
| `center` | `[number, number]` | `[90.3563, 23.8103]` | Initial center `[lng, lat]` (Dhaka). |
| `zoom` | `number` | `11` | Initial zoom. |
| `mapStyle` | `StyleSpecification \| string` | OSM raster | MapLibre style URL or spec. |
| `showToolbar` | `boolean` | `true` | Built-in Draw/Cancel button (top-right overlay). |
| `className` | `string` | — | Wrapper class — controls size. |

`center`, `zoom`, and `mapStyle` are read once at init. To change them later,
remount the component with a React `key`.

---

## Types

```ts
interface Office {
  id: number;
  name: string;
}

interface OfficeWithBoundary extends Office {
  boundary: GeoJSON.Feature<GeoJSON.Polygon> | null;
}
```

`onAssign` receives a GeoJSON **Feature** with **Polygon** geometry:

```json
{
  "type": "Feature",
  "properties": {},
  "geometry": { "type": "Polygon", "coordinates": [[[lng, lat], ...]] }
}
```

---

## Flow

The toolbar has two mutually-exclusive modes.

### Draw Boundary
1. Click **Draw Boundary** → cursor becomes a crosshair; click points, close the ring.
2. Polygon completes → assign dialog opens (preview + office picker).
3. Pick an office → **Assign** → `onAssign(officeId, geojson)` runs.
4. On success: dialog closes, draw resets. Update `offices` so the new boundary renders.

Selecting an office that already has a boundary shows an overwrite warning;
confirming replaces it (enforce one-boundary-per-office in your own data layer).

### Find Office
1. Click **Find Office** → cursor becomes a crosshair.
2. Click any point on the map → a dialog lists every office whose boundary
   contains that point (or "No office covers this point.").

This is a pure client-side point-in-polygon lookup over the `offices` you
already passed — no `onAssign`, no server call.

---

## Notes / gotchas (baked into this folder)

- **Tiles:** defaults to OpenStreetMap raster tiles — fine for dev, but OSM's
  tile policy disallows heavy production use. Pass your own `mapStyle` for prod.
- **mapbox-gl-draw + maplibre 4:** the plugin's default styles use a
  `line-dasharray` form that maplibre 4's validator rejects; this folder ships
  patched draw styles + a class remap so it works. Don't strip those.
- **Container height:** the map canvas needs a non-zero height from the wrapper,
  or it collapses to MapLibre's 300px default.
