import React from 'react';
import type { CounterLayout, EvaluatedGeometry, Point2D } from '../api';

interface CounterCanvasProps {
  layout: CounterLayout;
  geometry: EvaluatedGeometry | null;
  onEdgeClick: (edgeId: string) => void;
  onCornerClick: (cornerId: string) => void;
  selectedEdgeId?: string | null;
}

export const CounterCanvas: React.FC<CounterCanvasProps> = ({
  layout,
  geometry,
  onEdgeClick,
  onCornerClick,
  selectedEdgeId,
}) => {
  if (!geometry || geometry.polygonPoints.length === 0) {
    return <div className="canvas-placeholder">Drawing counter shape…</div>;
  }

  const points = geometry.polygonPoints;

  // Calculate bounding box with padding
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const padding = 36; // 36 inches padding for dimension labels and handles
  const viewBoxWidth = maxX - minX + padding * 2;
  const viewBoxHeight = maxY - minY + padding * 2;
  const viewBoxX = minX - padding;
  const viewBoxY = minY - padding;

  const polygonPointsStr = points.map((p) => `${p.x},${p.y}`).join(' ');

  // Compute edge line segments
  const edgesWithCoords = geometry.edges.map((edge, index) => {
    const p1 = points[index % points.length];
    const p2 = points[(index + 1) % points.length];
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    return {
      edge,
      p1,
      p2,
      midX,
      midY,
    };
  });

  // Calculate reasonable placement for sink and cooktop
  let sinkPos: Point2D | null = null;
  let cooktopPos: Point2D | null = null;

  if (layout.shape === 'Rectangle') {
    const l = layout.dimensions.length;
    const d = layout.dimensions.depth;
    if (layout.cutouts.sinkType !== 'None') {
      sinkPos = { x: l / 2, y: d / 2 };
    }
  } else if (layout.shape === 'LShape') {
    const mainL = layout.dimensions.mainLength;
    const mainD = layout.dimensions.mainDepth;
    const returnD = layout.dimensions.returnDepth;
    if (layout.cutouts.sinkType !== 'None') {
      sinkPos = { x: returnD + (mainL - returnD) * 0.45, y: mainD / 2 };
    }
    if (layout.cutouts.hasCooktop) {
      sinkPos = { x: returnD + (mainL - returnD) * 0.3, y: mainD / 2 };
      cooktopPos = { x: returnD + (mainL - returnD) * 0.75, y: mainD / 2 };
    }
  } else if (layout.shape === 'UShape') {
    const backL = layout.dimensions.backLength;
    const backD = layout.dimensions.backDepth;
    if (layout.cutouts.sinkType !== 'None') {
      sinkPos = { x: backL / 2, y: backD / 2 };
    }
    if (layout.cutouts.hasCooktop) {
      cooktopPos = { x: backL * 0.22, y: layout.dimensions.leftLength * 0.55 };
    }
  }

  return (
    <div className="canvas-container">
      <div className="canvas-legend">
        <span className="legend-item"><span className="legend-swatch finished"></span> Finished Edge</span>
        <span className="legend-item"><span className="legend-swatch wall"></span> Wall Edge</span>
        <span className="legend-item"><span className="legend-swatch splash"></span> Wall + Backsplash</span>
        <span className="legend-item"><span className="legend-swatch joined"></span> Joined Surface</span>
        <span className="legend-hint">💡 Click any edge or corner on the diagram to change it</span>
      </div>

      <svg
        viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxWidth} ${viewBoxHeight}`}
        className="counter-svg"
      >
        <defs>
          <pattern id="wallPattern" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#94a3b8" strokeWidth="1.5" />
          </pattern>
        </defs>

        {/* Counter slab surface */}
        <polygon
          points={polygonPointsStr}
          className="counter-slab-polygon"
        />

        {/* Render edges */}
        {edgesWithCoords.map(({ edge, p1, p2, midX, midY }) => {
          const isSelected = selectedEdgeId === edge.id;
          let edgeClass = 'edge-finished';
          let badgeText = `${Math.round(edge.lengthInches * 10) / 10}"`;

          if (edge.type === 'Wall') {
            edgeClass = edge.hasBacksplash ? 'edge-wall-splash' : 'edge-wall';
            badgeText = edge.hasBacksplash ? `${Math.round(edge.lengthInches * 10) / 10}" Wall (Splash)` : `${Math.round(edge.lengthInches * 10) / 10}" Wall`;
          } else if (edge.type === 'Joined') {
            edgeClass = 'edge-joined';
            badgeText = `${Math.round(edge.lengthInches * 10) / 10}" Joined`;
          }

          return (
            <g key={edge.id} className="edge-group">
              {/* Visible edge line */}
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                className={`edge-line ${edgeClass} ${isSelected ? 'selected' : ''}`}
              />

              {/* Wide invisible line for easy clicking */}
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                className="edge-hitbox"
                onClick={() => onEdgeClick(edge.id)}
              />

              {/* Edge dimension badge */}
              <g
                className="edge-badge-group"
                transform={`translate(${midX}, ${midY})`}
                onClick={() => onEdgeClick(edge.id)}
              >
                <rect
                  x="-38"
                  y="-11"
                  width="76"
                  height="22"
                  rx="11"
                  className={`edge-badge-bg ${isSelected ? 'selected' : ''}`}
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  className="edge-badge-text"
                >
                  {badgeText}
                </text>
              </g>
            </g>
          );
        })}

        {/* Render outside corner handles */}
        {geometry.corners.map((corner, i) => {
          const pt = points[i % points.length];
          if (!corner.isOutside) return null; // Inside corners stay standard seams

          const isRadius = corner.type === 'Radius';

          return (
            <g
              key={corner.id}
              transform={`translate(${pt.x}, ${pt.y})`}
              className="corner-group"
              onClick={() => onCornerClick(corner.id)}
            >
              <circle
                r="11"
                className={`corner-handle ${isRadius ? 'radius' : 'square'}`}
              />
              <text
                x="0"
                y="4"
                textAnchor="middle"
                className="corner-handle-text"
              >
                {isRadius ? 'R' : 'SQ'}
              </text>
            </g>
          );
        })}

        {/* Sink cutout visualizer */}
        {sinkPos && (
          <g transform={`translate(${sinkPos.x}, ${sinkPos.y})`} className="cutout-sink">
            <rect
              x="-14"
              y="-9"
              width="28"
              height="18"
              rx={layout.cutouts.sinkType === 'Undermount' ? '4' : '2'}
              className="sink-basin"
            />
            {/* Drain circle */}
            <circle cx="0" cy="0" r="2.5" className="sink-drain" />
            {/* Faucet hole(s) */}
            <circle cx="0" cy="-6" r="1.5" className="faucet-hole" />
            {layout.cutouts.faucetHoles > 1 && (
              <circle cx="4" cy="-6" r="1.5" className="faucet-hole" />
            )}
            <text x="0" y="5" textAnchor="middle" className="cutout-label">
              {layout.cutouts.sinkType === 'Undermount' ? 'Undermount Sink' : 'Drop-in Sink'}
            </text>
          </g>
        )}

        {/* Cooktop cutout visualizer */}
        {cooktopPos && (
          <g transform={`translate(${cooktopPos.x}, ${cooktopPos.y})`} className="cutout-cooktop">
            <rect
              x="-15"
              y="-10"
              width="30"
              height="20"
              rx="2"
              className="cooktop-body"
            />
            {/* 4 burners */}
            <circle cx="-7" cy="-4" r="3" className="cooktop-burner" />
            <circle cx="7" cy="-4" r="3" className="cooktop-burner" />
            <circle cx="-7" cy="4" r="3" className="cooktop-burner" />
            <circle cx="7" cy="4" r="3" className="cooktop-burner" />
            <text x="0" y="9" textAnchor="middle" className="cutout-label">
              Cooktop Cutout
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
