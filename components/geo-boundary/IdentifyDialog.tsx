'use client';

import type { OfficeWithBoundary } from './types';

interface Props {
  lng: number;
  lat: number;
  matches: OfficeWithBoundary[];
  onClose: () => void;
}

/** Shows which office boundaries contain a clicked point. */
export default function IdentifyDialog({ lng, lat, matches, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="w-[400px] max-w-[92vw] bg-white rounded-lg shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-800">Office at this point</h2>
          <button
            className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-xs text-gray-500 font-mono">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </p>

          {matches.length > 0 ? (
            <div>
              <p className="text-sm text-gray-700 mb-2">
                {matches.length === 1
                  ? 'This point belongs to:'
                  : `This point belongs to ${matches.length} offices:`}
              </p>
              <ul className="space-y-1">
                {matches.map((o) => (
                  <li
                    key={o.id}
                    className="flex items-center gap-2 text-sm font-medium text-gray-800 bg-blue-50 border border-blue-200 rounded px-3 py-2"
                  >
                    <span className="inline-block w-2 h-2 rounded-full bg-blue-500" />
                    {o.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-gray-500 bg-gray-50 border border-gray-200 rounded px-3 py-2">
              No office covers this point.
            </p>
          )}
        </div>

        <div className="flex justify-end px-5 py-3 border-t border-gray-200">
          <button
            className="px-4 py-1.5 rounded text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
