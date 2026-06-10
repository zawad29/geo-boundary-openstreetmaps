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
