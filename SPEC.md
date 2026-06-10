# Geo Boundary POC — Specification

## Overview

A single-page Next.js app where a dashboard user views a map showing all offices and their assigned geo boundaries. The user can draw a polygon on the map and assign it to an office. One office holds exactly one boundary at a time.

---

## Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 14 (App Router) | Full-stack, API routes + UI in one project |
| Database | SQLite via `better-sqlite3` | File-based, no server needed |
| Map library | MapLibre GL JS | Open-source, no API key required |
| Polygon drawing | `@mapbox/mapbox-gl-draw` | Plugin for MapLibre |
| Geo utilities | `@turf/boolean-point-in-polygon`, `@turf/helpers` | App-layer spatial queries, no DB dependency |
| Tile server | OpenStreetMap (`tile.openstreetmap.org`) | Dev/POC only |
| Styling | Tailwind CSS | Default with Next.js |

---

## Data Model

### Table: `offices`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT |
| `name` | TEXT | NOT NULL |

### Table: `boundaries`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT |
| `office_id` | INTEGER | NOT NULL, UNIQUE, FK → offices(id) |
| `geojson` | TEXT | NOT NULL — stores a GeoJSON `Feature` with `Polygon` geometry as a JSON string |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP |

> `UNIQUE` on `office_id` enforces the one-office-one-boundary rule at the DB level.

### Seed Data (hardcoded, inserted on first run if `offices` table is empty)

```
id=1   name="Head Office"
id=2   name="Dhaka North Branch"
id=3   name="Dhaka South Branch"
id=4   name="Dhaka West Branch"
id=5   name="Dhaka East Branch"
id=6   name="Chittagong Main Office"
id=7   name="Chittagong Port Office"
id=8   name="Sylhet Office"
id=9   name="Rajshahi Office"
id=10  name="Khulna Office"
id=11  name="Barisal Office"
id=12  name="Rangpur Office"
id=13  name="Mymensingh Office"
id=14  name="Comilla Office"
id=15  name="Narayanganj Office"
id=16  name="Gazipur Office"
id=17  name="Bogura Office"
id=18  name="Jessore Office"
id=19  name="Cox's Bazar Office"
id=20  name="Tangail Office"
```

---

## File Structure

```
geo-boundary-poc/
├── app/
│   ├── layout.tsx                  # Root layout, imports globals.css
│   ├── page.tsx                    # Dashboard page (server component shell)
│   ├── globals.css
│   └── api/
│       ├── offices/
│       │   └── route.ts            # GET /api/offices
│       └── boundaries/
│           └── route.ts            # POST /api/boundaries
├── components/
│   ├── MapView.tsx                 # MapLibre map — "use client"
│   ├── DrawControl.tsx             # mapbox-gl-draw integration — "use client"
│   ├── AssignDialog.tsx            # Assignment modal — "use client"
│   └── BoundaryPreview.tsx         # SVG polygon preview — "use client"
├── lib/
│   ├── db.ts                       # SQLite init, schema creation, seed
│   └── geo.ts                      # Turf.js helpers (future use)
├── types/
│   └── index.ts                    # Shared TypeScript types
├── next.config.js
└── package.json
```

---

## Shared Types (`types/index.ts`)

```typescript
export interface Office {
  id: number;
  name: string;
}

export interface Boundary {
  id: number;
  officeId: number;
  geojson: GeoJSON.Feature<GeoJSON.Polygon>;
  createdAt: string;
  updatedAt: string;
}

export interface OfficeWithBoundary extends Office {
  boundary: GeoJSON.Feature<GeoJSON.Polygon> | null;
}
```

---

## API Routes

### `GET /api/offices`

Returns all offices with their assigned boundary (or `null` if none assigned yet).

**Response `200`:**
```json
[
  {
    "id": 1,
    "name": "Head Office",
    "boundary": {
      "type": "Feature",
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[90.3563, 23.8103], ...]]
      },
      "properties": {}
    }
  },
  {
    "id": 2,
    "name": "Dhaka North Branch",
    "boundary": null
  }
]
```

---

### `POST /api/boundaries`

Creates or overwrites the boundary for a given office. If the office already has a boundary, it is deleted and replaced.

**Request body:**
```json
{
  "officeId": 2,
  "geojson": {
    "type": "Feature",
    "geometry": {
      "type": "Polygon",
      "coordinates": [[[90.3563, 23.8103], ...]]
    },
    "properties": {}
  }
}
```

**Validation:**
- `officeId` must be a valid integer referencing an existing office.
- `geojson.geometry.type` must be `"Polygon"`.

**Response `200`:**
```json
{ "success": true, "officeId": 2 }
```

**Response `400`:**
```json
{ "error": "Invalid officeId" }
```

**Implementation note:** Use a SQLite `INSERT OR REPLACE` (or `DELETE` then `INSERT`) within a transaction to ensure atomicity.

---

## Database Initialization (`lib/db.ts`)

- On module import, open (or create) `geo-boundary-poc.db` in the project root.
- Run `CREATE TABLE IF NOT EXISTS` for both tables.
- Run seed: check `SELECT COUNT(*) FROM offices`. If `0`, insert the 5 seed offices.
- Export the `db` instance for use in API routes.

---

## UI — Dashboard Page

### Layout

```
┌─────────────────────────────────────────────────────────┐
│  Geo Boundary POC                        [Draw Boundary] │  ← header bar
├─────────────────────────────────────────────────────────┤
│                                                         │
│                                                         │
│                     MapView                             │
│              (fills remaining viewport)                 │
│                                                         │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

- The header is a thin bar (height ~52px) containing the app title on the left and the **Draw Boundary** toggle button on the right.
- The map fills 100% of the remaining viewport height (`calc(100vh - 52px)`).

---

## Component: `MapView`

**Responsibilities:**
- Initialize a MapLibre GL JS map centered on Dhaka, Bangladesh (`[90.3563, 23.8103]`, zoom `11`).
- Use OSM tiles: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`.
- On mount, fetch `GET /api/offices` and render all boundaries that are non-null as filled polygons on the map.
- Each boundary polygon is rendered with:
  - Fill: semi-transparent blue (`rgba(59, 130, 246, 0.2)`)
  - Stroke: solid blue (`#3B82F6`), width `2px`
  - Label: office name centered inside the polygon (using MapLibre symbol layer)
- Accept a prop `drawingEnabled: boolean`. When `true`, activate `DrawControl`. When `false`, deactivate it.
- Accept a prop `onPolygonComplete: (geojson: GeoJSON.Feature<GeoJSON.Polygon>) => void`. Fire this when the user finishes drawing a polygon.
- After a boundary is saved (parent notifies via a prop or state refresh), re-fetch `GET /api/offices` and re-render all boundary layers.

**MapLibre layer IDs to manage:**
- `boundaries-fill` — fill layer
- `boundaries-line` — line layer
- `boundaries-labels` — symbol layer
- Source ID: `boundaries-source`

---

## Component: `DrawControl`

**Responsibilities:**
- Wrap `@mapbox/mapbox-gl-draw` and attach/detach it to the MapLibre map instance.
- Configure draw mode to `draw_polygon` when `drawingEnabled` is `true`.
- When the user closes the polygon (clicks the first point, or double-clicks the last point), the `draw.create` event fires. Extract the drawn feature and call `onPolygonComplete`.
- After calling `onPolygonComplete`, immediately delete the drawn feature from the draw layer (the actual boundary will be rendered by the main map layer after confirmation).
- When `drawingEnabled` is set to `false`, remove all draw features and reset mode to `simple_select`.

**Cursor:** Change the map cursor to `crosshair` when drawing mode is active; revert to `grab` when inactive.

---

## Component: `AssignDialog`

**Trigger:** Opened by the parent (`page.tsx`) when `onPolygonComplete` fires.

**Props:**
```typescript
interface AssignDialogProps {
  polygon: GeoJSON.Feature<GeoJSON.Polygon>;
  offices: OfficeWithBoundary[];
  onConfirm: (officeId: number) => Promise<void>;
  onCancel: () => void;
}
```

### Dialog Layout

```
┌──────────────────────────────────────────────┐
│  Assign Geo Boundary                       ✕ │
├──────────────────────────────────────────────┤
│                                              │
│  ┌────────────────────────────────────────┐  │
│  │                                        │  │
│  │         BoundaryPreview (SVG)          │  │  ← 200px tall
│  │         (drawn polygon)                │  │
│  │                                        │  │
│  └────────────────────────────────────────┘  │
│                                              │
│  Select Office                               │
│  ┌────────────────────────────────────────┐  │
│  │  -- Select an office --            ▼   │  │
│  └────────────────────────────────────────┘  │
│                                              │
│  ┌────────────────────────────────────────┐  │  ← shown only when
│  │  ⚠  This office already has a         │  │    selected office
│  │     boundary. Confirming will          │  │    has an existing
│  │     overwrite it.                      │  │    boundary
│  └────────────────────────────────────────┘  │
│                                              │
│            [Cancel]        [Assign]          │
└──────────────────────────────────────────────┘
```

### Behavior

| State | Assign button | Warning |
|---|---|---|
| No office selected | Disabled | Hidden |
| Office selected, no existing boundary | Enabled | Hidden |
| Office selected, has existing boundary | Enabled | Visible |

- **Cancel:** Close dialog. Discard the drawn polygon. Disable draw mode.
- **Assign:** Call `POST /api/boundaries` with `officeId` and `geojson`. On success: close dialog, refresh map boundaries, disable draw mode. On failure: show inline error message below the button row.
- The dialog renders as a centered modal overlay. Clicking outside the dialog does the same as Cancel.
- The `✕` button in the header also cancels.

---

## Component: `BoundaryPreview`

**Responsibilities:**
- Accept a `GeoJSON.Feature<GeoJSON.Polygon>` and render it as a simple SVG inside the dialog.
- Normalize the polygon coordinates to fit within a fixed `200 × 200` SVG viewBox with 10px padding on all sides.
- Fill: `rgba(59, 130, 246, 0.25)`, stroke: `#3B82F6`, stroke-width: `1.5`.
- No map tiles — this is a plain SVG outline only.

**Normalization logic:**
1. Extract all `[lng, lat]` coordinate pairs.
2. Find `minLng`, `maxLng`, `minLat`, `maxLat`.
3. Scale each point to fit within `[10, 190]` on both axes, preserving aspect ratio.
4. Flip the Y axis (SVG Y grows downward; latitude grows upward).
5. Build an SVG `<polygon>` or `<path>` from the scaled points.

---

## Page: `app/page.tsx`

**State (managed at the page level):**

```typescript
const [offices, setOffices] = useState<OfficeWithBoundary[]>([]);
const [drawingEnabled, setDrawingEnabled] = useState(false);
const [pendingPolygon, setPendingPolygon] = useState<GeoJSON.Feature<GeoJSON.Polygon> | null>(null);
const [dialogOpen, setDialogOpen] = useState(false);
```

**Behavior flow:**

```
1. On mount → fetch /api/offices → setOffices

2. User clicks "Draw Boundary" button
   → setDrawingEnabled(true)
   → button label changes to "Cancel Drawing"
   → map cursor changes to crosshair

3. User draws polygon on map
   → onPolygonComplete fires with GeoJSON feature
   → setPendingPolygon(feature)
   → setDialogOpen(true)
   → drawing mode stays active (so user sees the shape) 
      until dialog is confirmed or cancelled

4a. User cancels dialog
   → setDialogOpen(false)
   → setPendingPolygon(null)
   → setDrawingEnabled(false)
   → draw layer cleared

4b. User confirms dialog
   → POST /api/boundaries
   → on success:
      - setDialogOpen(false)
      - setPendingPolygon(null)
      - setDrawingEnabled(false)
      - re-fetch /api/offices → setOffices (map re-renders boundaries)
   → on failure:
      - show error inside dialog

5. "Cancel Drawing" button (when draw mode is active, before polygon is drawn)
   → setDrawingEnabled(false)
   → draw layer cleared
```

---

## Draw Boundary Toggle Button

| State | Label | Style |
|---|---|---|
| Draw mode OFF | `Draw Boundary` | Primary blue button |
| Draw mode ON (no polygon yet) | `Cancel Drawing` | Red/destructive style |
| Dialog open | Button disabled | Greyed out |

---

## Map Boundary Rendering Rules

- All offices with a non-null boundary are always rendered on the map, regardless of draw mode.
- Each boundary polygon has an office name label rendered at the polygon's visual centroid (use `@turf/centroid` to calculate).
- When a new boundary is saved, update the `boundaries-source` data in-place using `map.getSource('boundaries-source').setData(...)` — no full map re-render.

---

## Error States

| Scenario | Handling |
|---|---|
| `GET /api/offices` fails on load | Show a small toast/banner: "Failed to load office data. Refresh to try again." |
| `POST /api/boundaries` fails | Show inline error inside the dialog below the button row: "Failed to save boundary. Please try again." |
| User tries to draw before map is ready | Draw button is disabled until map fires the `load` event |

---

## Dependencies (`package.json` additions)

```json
{
  "dependencies": {
    "better-sqlite3": "^9.x",
    "maplibre-gl": "^4.x",
    "@mapbox/mapbox-gl-draw": "^1.x",
    "@turf/boolean-point-in-polygon": "^7.x",
    "@turf/centroid": "^7.x",
    "@turf/helpers": "^7.x",
    "@types/geojson": "^7946.x"
  },
  "devDependencies": {
    "@types/better-sqlite3": "^7.x",
    "@types/mapbox__mapbox-gl-draw": "^1.x"
  }
}
```

> `maplibre-gl` must be imported only in client components (`"use client"`). Use `dynamic(() => import('../components/MapView'), { ssr: false })` in `page.tsx` to avoid SSR issues.

---

## OSM Attribution

MapLibre must display the OSM attribution. Add this to the map init options:

```typescript
attributionControl: true  // default, shows © OpenStreetMap contributors
```

This is required by OSM's tile usage policy even for development.

---

## Out of Scope (POC)

- User authentication
- Office CRUD (offices are pre-seeded)
- Deleting a boundary
- Multiple polygons per office
- Multi-polygon (non-contiguous) boundaries
- Boundary history / audit log
- Mobile responsiveness
