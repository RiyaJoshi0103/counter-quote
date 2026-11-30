import React from 'react';
import type { CounterLayout, EdgeConfig, ShapeType } from '../api';

const MATERIALS = ['Granite', 'Quartz', 'Marble'];
const EDGE_PROFILES = ['Eased', 'Bevel', 'Bullnose', 'Ogee'];

interface DimensionEditorProps {
  layout: CounterLayout;
  material: string;
  onLayoutChange: (newLayout: CounterLayout | ((prev: CounterLayout) => CounterLayout)) => void;
  onMaterialChange: (newMaterial: string) => void;
  selectedEdgeId: string | null;
  onSelectEdge: (id: string | null) => void;
  evaluatedEdges: EdgeConfig[];
}

export const DimensionEditor: React.FC<DimensionEditorProps> = ({
  layout,
  material,
  onLayoutChange,
  onMaterialChange,
  selectedEdgeId,
  onSelectEdge,
  evaluatedEdges,
}) => {
  const handleShapeChange = (shape: ShapeType) => {
    if (shape === layout.shape) return;
    onLayoutChange({
      ...layout,
      shape,
      // Clear custom edges/corners so server initializes defaults for the new shape
      edges: [],
      corners: [],
    });
    onSelectEdge(null);
  };

  const updateDimension = (field: keyof typeof layout.dimensions, val: number) => {
    onLayoutChange((prev) => ({
      ...prev,
      dimensions: {
        ...prev.dimensions,
        [field]: val,
      },
    }));
  };

  // Keep computed length and label from the preview; take only type and hasBacksplash from the user's saved edge.
  const effectiveEdges = React.useMemo(() => {
    if (!evaluatedEdges || evaluatedEdges.length === 0) return layout.edges;
    const userMap = new Map(layout.edges.map((e) => [e.id, e]));
    return evaluatedEdges.map((de) => {
      const saved = userMap.get(de.id);
      if (!saved) return de;
      return {
        ...de, // keep computed lengthInches and label from preview
        type: saved.type,
        hasBacksplash: saved.hasBacksplash,
      };
    });
  }, [evaluatedEdges, layout.edges]);

  const updateEdge = (edgeId: string, updates: Partial<EdgeConfig>) => {
    onLayoutChange((prevLayout) => {
      const defaultEdges = evaluatedEdges && evaluatedEdges.length > 0 ? evaluatedEdges : [];
      const userMap = new Map(prevLayout.edges.map((e) => [e.id, e]));

      const baseEdges =
        defaultEdges.length > 0
          ? defaultEdges.map((de) => {
              const saved = userMap.get(de.id);
              if (!saved) return de;
              return {
                ...de, // keep computed length and label from preview
                type: saved.type,
                hasBacksplash: saved.hasBacksplash,
              };
            })
          : prevLayout.edges;

      const updatedEdges = baseEdges.map((e) => {
        if (e.id === edgeId) {
          const nextType = updates.type ?? e.type;
          return {
            ...e, // keep computed length and label from preview
            ...updates,
            hasBacksplash: nextType === 'Wall' ? (updates.hasBacksplash ?? e.hasBacksplash) : false,
          };
        }
        return e;
      });

      return {
        ...prevLayout,
        edges: updatedEdges,
      };
    });
  };

  const selectedEdge = effectiveEdges.find((e) => e.id === selectedEdgeId);

  return (
    <div className="dimension-editor">
      {/* Shape Selector */}
      <div className="control-section">
        <label className="section-title">Counter Shape</label>
        <div className="shape-button-group">
          <button
            type="button"
            className={`shape-button ${layout.shape === 'Rectangle' ? 'active' : ''}`}
            onClick={() => handleShapeChange('Rectangle')}
          >
            <span className="shape-icon">▭</span>
            <span>Rectangle</span>
          </button>
          <button
            type="button"
            className={`shape-button ${layout.shape === 'LShape' ? 'active' : ''}`}
            onClick={() => handleShapeChange('LShape')}
          >
            <span className="shape-icon">⌞</span>
            <span>L-Shape</span>
          </button>
          <button
            type="button"
            className={`shape-button ${layout.shape === 'UShape' ? 'active' : ''}`}
            onClick={() => handleShapeChange('UShape')}
          >
            <span className="shape-icon">⊔</span>
            <span>U-Shape</span>
          </button>
        </div>
      </div>

      {/* Dimensions Controls */}
      <div className="control-section">
        <label className="section-title">Dimensions (Inches)</label>
        {layout.shape === 'Rectangle' && (
          <div className="dimension-inputs-grid">
            <label>
              Length (in)
              <input
                type="number"
                min="12"
                max="360"
                step="0.5"
                value={layout.dimensions.length}
                onChange={(e) => updateDimension('length', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Depth (in)
              <input
                type="number"
                min="12"
                max="120"
                step="0.5"
                value={layout.dimensions.depth}
                onChange={(e) => updateDimension('depth', parseFloat(e.target.value) || 0)}
              />
            </label>
          </div>
        )}

        {layout.shape === 'LShape' && (
          <div className="dimension-inputs-grid">
            <label>
              Main Run Length (in)
              <input
                type="number"
                min="24"
                max="360"
                step="0.5"
                value={layout.dimensions.mainLength}
                onChange={(e) => updateDimension('mainLength', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Main Depth (in)
              <input
                type="number"
                min="12"
                max="120"
                step="0.5"
                value={layout.dimensions.mainDepth}
                onChange={(e) => updateDimension('mainDepth', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Return Run Length (in)
              <input
                type="number"
                min="24"
                max="360"
                step="0.5"
                value={layout.dimensions.returnLength}
                onChange={(e) => updateDimension('returnLength', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Return Depth (in)
              <input
                type="number"
                min="12"
                max="120"
                step="0.5"
                value={layout.dimensions.returnDepth}
                onChange={(e) => updateDimension('returnDepth', parseFloat(e.target.value) || 0)}
              />
            </label>
          </div>
        )}

        {layout.shape === 'UShape' && (
          <div className="dimension-inputs-grid">
            <label>
              Left Outside Run (in)
              <input
                type="number"
                min="24"
                max="360"
                step="0.5"
                value={layout.dimensions.leftLength}
                onChange={(e) => updateDimension('leftLength', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Left Depth (in)
              <input
                type="number"
                min="12"
                max="120"
                step="0.5"
                value={layout.dimensions.leftDepth}
                onChange={(e) => updateDimension('leftDepth', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Back Outside Run (in)
              <input
                type="number"
                min="24"
                max="360"
                step="0.5"
                value={layout.dimensions.backLength}
                onChange={(e) => updateDimension('backLength', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Back Depth (in)
              <input
                type="number"
                min="12"
                max="120"
                step="0.5"
                value={layout.dimensions.backDepth}
                onChange={(e) => updateDimension('backDepth', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Right Outside Run (in)
              <input
                type="number"
                min="24"
                max="360"
                step="0.5"
                value={layout.dimensions.rightLength}
                onChange={(e) => updateDimension('rightLength', parseFloat(e.target.value) || 0)}
              />
            </label>
            <label>
              Right Depth (in)
              <input
                type="number"
                min="12"
                max="120"
                step="0.5"
                value={layout.dimensions.rightDepth}
                onChange={(e) => updateDimension('rightDepth', parseFloat(e.target.value) || 0)}
              />
            </label>
          </div>
        )}
      </div>

      {/* Material & Edge Profile */}
      <div className="control-section">
        <label className="section-title">Material & Edge Work</label>
        <div className="dimension-inputs-grid">
          <label>
            Slab Material
            <select value={material} onChange={(e) => onMaterialChange(e.target.value)}>
              {MATERIALS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label>
            Finished Edge Profile
            <select
              value={layout.edgeProfile}
              onChange={(e) => onLayoutChange({ ...layout, edgeProfile: e.target.value })}
            >
              {EDGE_PROFILES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Cutouts & Fixtures */}
      <div className="control-section">
        <label className="section-title">Cutouts & Openings</label>
        <div className="dimension-inputs-grid">
          <label>
            Sink Cutout
            <select
              value={layout.cutouts.sinkType}
              onChange={(e) =>
                onLayoutChange({
                  ...layout,
                  cutouts: {
                    ...layout.cutouts,
                    sinkType: e.target.value as 'None' | 'Undermount' | 'DropIn',
                  },
                })
              }
            >
              <option value="None">None</option>
              <option value="Undermount">Undermount Sink (+$175)</option>
              <option value="DropIn">Drop-in Sink (+$90)</option>
            </select>
          </label>
          {layout.cutouts.sinkType !== 'None' && (
            <label>
              Faucet Holes
              <input
                type="number"
                min="1"
                max="4"
                value={layout.cutouts.faucetHoles}
                onChange={(e) =>
                  onLayoutChange({
                    ...layout,
                    cutouts: {
                      ...layout.cutouts,
                      faucetHoles: parseInt(e.target.value, 10) || 1,
                    },
                  })
                }
              />
              <span className="input-hint">1st included, additional $15 each</span>
            </label>
          )}
        </div>
        <div className="checkbox-row">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={layout.cutouts.hasCooktop}
              onChange={(e) =>
                onLayoutChange({
                  ...layout,
                  cutouts: {
                    ...layout.cutouts,
                    hasCooktop: e.target.checked,
                  },
                })
              }
            />
            Cooktop Cutout (+$125)
          </label>
        </div>
      </div>

      {/* Edge Selector Dropdown / Helper */}
      <div className="control-section">
        <label className="section-title">Edge & Backsplash Settings</label>
        <p className="field-hint">Click any edge on the drawing or pick from the list below:</p>
        <select
          value={selectedEdgeId || ''}
          onChange={(e) => onSelectEdge(e.target.value || null)}
          className="edge-dropdown"
        >
          <option value="">-- Choose an edge to edit --</option>
          {effectiveEdges.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label} ({Math.round(e.lengthInches * 10) / 10}&quot; - {e.type}{e.hasBacksplash ? ' + Splash' : ''})
            </option>
          ))}
        </select>
      </div>

      {/* Selected Edge Inspector */}
      {selectedEdge && (
        <div className="control-section edge-inspector-card">
          <div className="inspector-header">
            <label className="section-title">
              Edge: <strong>{selectedEdge.label || selectedEdge.id}</strong> ({Math.round(selectedEdge.lengthInches * 10) / 10}&quot;)
            </label>
            <button type="button" className="close-btn" onClick={() => onSelectEdge(null)}>
              ✕
            </button>
          </div>
          <div className="edge-type-selector">
            <label className="radio-label">
              <input
                type="radio"
                name={`edge-type-${selectedEdge.id}`}
                value="Finished"
                checked={selectedEdge.type === 'Finished'}
                onChange={() => updateEdge(selectedEdge.id, { type: 'Finished', hasBacksplash: false })}
              />
              Finished / Polished
            </label>
            <label className="radio-label">
              <input
                type="radio"
                name={`edge-type-${selectedEdge.id}`}
                value="Wall"
                checked={selectedEdge.type === 'Wall'}
                onChange={() => updateEdge(selectedEdge.id, { type: 'Wall' })}
              />
              Against Wall
            </label>
            <label className="radio-label">
              <input
                type="radio"
                name={`edge-type-${selectedEdge.id}`}
                value="Joined"
                checked={selectedEdge.type === 'Joined'}
                onChange={() => updateEdge(selectedEdge.id, { type: 'Joined', hasBacksplash: false })}
              />
              Joined to Surface
            </label>
          </div>
          {selectedEdge.type === 'Wall' && (
            <label className="checkbox-label splash-toggle">
              <input
                type="checkbox"
                checked={selectedEdge.hasBacksplash}
                onChange={(e) => updateEdge(selectedEdge.id, { hasBacksplash: e.target.checked })}
              />
              Include 4&quot; Backsplash ($18/ln ft)
            </label>
          )}
        </div>
      )}
    </div>
  );
};
