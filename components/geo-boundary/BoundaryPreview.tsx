'use client';

interface Props {
  polygon: GeoJSON.Feature<GeoJSON.Polygon>;
}

const SIZE = 200;
const PAD = 10;
const SPAN = SIZE - PAD * 2; // 180 → maps to [10, 190]

/** Plain SVG outline of a polygon, normalized to fit a 200×200 box. No tiles. */
export default function BoundaryPreview({ polygon }: Props) {
  const ring = polygon.geometry.coordinates[0] ?? [];
  if (ring.length === 0) return null;

  const lngs = ring.map((c) => c[0]);
  const lats = ring.map((c) => c[1]);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  // Preserve aspect ratio: scale by the larger extent, center the smaller axis.
  const wLng = maxLng - minLng || 1;
  const hLat = maxLat - minLat || 1;
  const scale = SPAN / Math.max(wLng, hLat);
  const offX = (SPAN - wLng * scale) / 2;
  const offY = (SPAN - hLat * scale) / 2;

  const points = ring
    .map(([lng, lat]) => {
      const x = PAD + offX + (lng - minLng) * scale;
      // Flip Y: latitude grows up, SVG y grows down.
      const y = PAD + offY + (maxLat - lat) * scale;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      width="100%"
      height="200"
      className="bg-gray-50 rounded"
    >
      <polygon
        points={points}
        fill="rgba(59, 130, 246, 0.25)"
        stroke="#3B82F6"
        strokeWidth={1.5}
      />
    </svg>
  );
}
