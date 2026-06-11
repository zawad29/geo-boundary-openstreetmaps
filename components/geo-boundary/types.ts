import type { StyleSpecification } from 'maplibre-gl';

/** An office that can own a geo boundary. */
export interface Office {
  id: number;
  name: string;
}

/** An office plus its currently assigned boundary (or `null` if unassigned). */
export interface OfficeWithBoundary extends Office {
  boundary: GeoJSON.Feature<GeoJSON.Polygon> | null;
}

/** Props for the top-level <GeoBoundaryEditor> drop-in component. */
export interface GeoBoundaryEditorProps {
  /** Offices to render on the map + offer in the assign dialog. Host-owned. */
  offices: OfficeWithBoundary[];
  /**
   * Called when the user confirms an assignment. The host persists it however
   * it likes, then updates its own `offices` array so the map re-renders.
   * Throw (or reject) to surface the inline "failed to save" error in the dialog.
   */
  onAssign: (
    officeId: number,
    geojson: GeoJSON.Feature<GeoJSON.Polygon>,
  ) => Promise<void>;
  /** Initial map center [lng, lat]. Default: Dhaka [90.3563, 23.8103]. */
  center?: [number, number];
  /** Initial zoom. Default: 11. */
  zoom?: number;
  /** MapLibre style (URL or spec). Default: OpenStreetMap raster tiles. */
  mapStyle?: StyleSpecification | string;
  /** Show the built-in Draw/Cancel toolbar button. Default: true. */
  showToolbar?: boolean;
  /** Wrapper className — the host controls the editor's size via this. */
  className?: string;
}
