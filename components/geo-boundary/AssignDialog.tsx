'use client';

import { useState } from 'react';
import BoundaryPreview from './BoundaryPreview';
import type { OfficeWithBoundary } from './types';

interface Props {
  polygon: GeoJSON.Feature<GeoJSON.Polygon>;
  offices: OfficeWithBoundary[];
  onConfirm: (officeId: number) => Promise<void>;
  onCancel: () => void;
}

/** Centered modal: preview the drawn polygon + pick an office to assign it to. */
export default function AssignDialog({ polygon, offices, onConfirm, onCancel }: Props) {
  const [selected, setSelected] = useState<number | ''>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const selectedOffice = offices.find((o) => o.id === selected);
  const hasExisting = !!selectedOffice?.boundary;

  const handleAssign = async () => {
    if (selected === '' || saving) return;
    setSaving(true);
    setError(false);
    try {
      await onConfirm(selected);
    } catch {
      setError(true);
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onCancel}
    >
      <div
        className="w-[440px] max-w-[92vw] bg-white rounded-lg shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-800">Assign Geo Boundary</h2>
          <button
            className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            onClick={onCancel}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="border border-gray-200 rounded">
            <BoundaryPreview polygon={polygon} />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Select Office
            </label>
            <select
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              value={selected}
              onChange={(e) =>
                setSelected(e.target.value === '' ? '' : Number(e.target.value))
              }
            >
              <option value="">-- Select an office --</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.boundary ? ' (has boundary)' : ''}
                </option>
              ))}
            </select>
          </div>

          {hasExisting && (
            <div className="flex gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded px-3 py-2">
              <span>⚠</span>
              <span>This office already has a boundary. Confirming will overwrite it.</span>
            </div>
          )}

          {error && (
            <p className="text-sm text-red-600">Failed to save boundary. Please try again.</p>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-200">
          <button
            className="px-4 py-1.5 rounded text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            className="px-4 py-1.5 rounded text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleAssign}
            disabled={selected === '' || saving}
          >
            {saving ? 'Saving…' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  );
}
