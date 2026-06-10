import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point } from '@turf/helpers';

// Future use: app-layer spatial query — is a [lng, lat] inside a boundary polygon?
export function pointInPolygon(
  lng: number,
  lat: number,
  polygon: GeoJSON.Feature<GeoJSON.Polygon>,
): boolean {
  return booleanPointInPolygon(point([lng, lat]), polygon);
}
