import React from 'react';
import type { EdgeConfig } from '../api';

const EDGE_PROFILES = ['Eased', 'Bevel', 'Bullnose', 'Ogee'];

interface EdgeOptionsEditorProps {
  selectedEdgeId: string | null;
  onSelectEdge: (id: string | null) => void;
  edges: EdgeConfig[];
  onUpdateEdge: (edgeId: string, updates: Partial<EdgeConfig>) => void;
  jobEdgeProfile?: string;
}

export const EdgeOptionsEditor: React.FC<EdgeOptionsEditorProps> = ({
  selectedEdgeId,
  onSelectEdge,
  edges,
  onUpdateEdge,
  jobEdgeProfile,
}) => {
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId);

  return (
    <div className="card edge-options-card">
      <div className="card-header">
        <h2>Edge & Backsplash Options</h2>
        <span className="card-subtitle">Click an edge on drawing or choose from dropdown</span>
      </div>

      <div className="edge-selector-control">
        <label htmlFor="edge-dropdown-select" className="field-label">
          Selected Edge:
        </label>
        <select
          id="edge-dropdown-select"
          value={selectedEdgeId || ''}
          onChange={(e) => onSelectEdge(e.target.value || null)}
          className="edge-dropdown"
        >
          <option value="">-- Choose an edge to edit --</option>
          {edges.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label} ({Math.round(e.lengthInches * 10) / 10}&quot; &bull; {e.type}
              {e.type === 'Finished' && e.edgeProfile ? ` (${e.edgeProfile})` : ''}
              {e.hasBacksplash ? ' + Backsplash' : ''})
            </option>
          ))}
        </select>
      </div>

      {selectedEdge ? (
        <div className="selected-edge-details">
          <div className="edge-details-header">
            <div>
              <strong>Edge {selectedEdge.label || selectedEdge.id}</strong>
              <span className="edge-length-tag">
                {Math.round(selectedEdge.lengthInches * 10) / 10} inches
              </span>
            </div>
            <button
              type="button"
              className="deselect-edge-btn"
              onClick={() => onSelectEdge(null)}
              title="Deselect edge"
            >
              ✕ Deselect
            </button>
          </div>

          <div className="edge-type-radios">
            <label className={`radio-pill ${selectedEdge.type === 'Finished' ? 'active' : ''}`}>
              <input
                type="radio"
                name={`edge-type-${selectedEdge.id}`}
                value="Finished"
                checked={selectedEdge.type === 'Finished'}
                onChange={() => onUpdateEdge(selectedEdge.id, { type: 'Finished', hasBacksplash: false })}
              />
              Finished / Polished
            </label>
            <label className={`radio-pill ${selectedEdge.type === 'Wall' ? 'active' : ''}`}>
              <input
                type="radio"
                name={`edge-type-${selectedEdge.id}`}
                value="Wall"
                checked={selectedEdge.type === 'Wall'}
                onChange={() => onUpdateEdge(selectedEdge.id, { type: 'Wall' })}
              />
              Against Wall
            </label>
            <label className={`radio-pill ${selectedEdge.type === 'Joined' ? 'active' : ''}`}>
              <input
                type="radio"
                name={`edge-type-${selectedEdge.id}`}
                value="Joined"
                checked={selectedEdge.type === 'Joined'}
                onChange={() => onUpdateEdge(selectedEdge.id, { type: 'Joined', hasBacksplash: false })}
              />
              Joined Surface
            </label>
          </div>

          {selectedEdge.type === 'Finished' && (
            <div className="edge-profile-override">
              <label htmlFor={`edge-profile-${selectedEdge.id}`} className="field-label">
                Edge Profile:
              </label>
              <select
                id={`edge-profile-${selectedEdge.id}`}
                className="edge-dropdown"
                value={selectedEdge.edgeProfile ?? ''}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, { edgeProfile: e.target.value || null })
                }
              >
                <option value="">
                  {jobEdgeProfile ? `Same as job (${jobEdgeProfile})` : 'Same as job'}
                </option>
                {EDGE_PROFILES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedEdge.type === 'Wall' && (
            <div className="splash-toggle-container">
              <label className="checkbox-label splash-toggle">
                <input
                  type="checkbox"
                  checked={selectedEdge.hasBacksplash}
                  onChange={(e) => onUpdateEdge(selectedEdge.id, { hasBacksplash: e.target.checked })}
                />
                <span>Include 4-inch Standard Backsplash ($18/ln ft)</span>
              </label>
            </div>
          )}
        </div>
      ) : (
        <div className="no-edge-selected-hint">
          Click any edge on the drawing above or choose from the dropdown to toggle Wall, Finished, or Backsplash.
        </div>
      )}
    </div>
  );
};
