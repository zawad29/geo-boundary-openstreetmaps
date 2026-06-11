import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point } from '@turf/helpers';

/** Is the [lng, lat] inside the boundary polygon? */
export function pointInPolygon(
  lng: number,
  lat: number,
  polygon: GeoJSON.Feature<GeoJSON.Polygon>,
): boolean {
  return booleanPointInPolygon(point([lng, lat]), polygon);
}
