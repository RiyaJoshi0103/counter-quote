import React from 'react';
import type { CounterLayout, EvaluatedGeometry } from '../api';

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

  // Calculate bounding box with ample padding for outward labels
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const padding = 20; // Padding in inches around the counter
  const viewBoxWidth = maxX - minX + padding * 2;
  const viewBoxHeight = maxY - minY + padding * 2;
  const viewBoxX = minX - padding;
  const viewBoxY = minY - padding;

  const polygonPointsStr = points.map((p) => `${p.x},${p.y}`).join(' ');

  // Compute edge line segments and outward label positions
  const edgesWithCoords = geometry.edges.map((edge, index) => {
    const p1 = points[index % points.length];
    const p2 = points[(index + 1) % points.length];
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;

    // Outward normal vector for clockwise polygon vertices in SVG coordinate space (Y downwards)
    // Travel vector: (dx, dy)
    // Left-perpendicular vector (outward in SVG clockwise): (dy / len, -dx / len)
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const normX = dy / len;
    const normY = -dx / len;

    // Distance outside the edge
    const labelOffset = 8.5;
    const labelX = midX + normX * labelOffset;
    const labelY = midY + normY * labelOffset;

    return {
      edge,
      p1,
      p2,
      midX,
      midY,
      labelX,
      labelY,
    };
  });

  // Calculate placement for sink and cooktop cleanly inside counter legs
  let sinkPos: { x: number; y: number; w: number; h: number } | null = null;
  let cooktopPos: { x: number; y: number; w: number; h: number } | null = null;

  if (layout.shape === 'Rectangle') {
    const l = layout.dimensions.length;
    const d = layout.dimensions.depth;
    const hasSink = layout.cutouts.sinkType !== 'None';
    const hasCooktop = layout.cutouts.hasCooktop;

    if (hasSink && hasCooktop) {
      sinkPos = { x: l * 0.28, y: d / 2, w: Math.min(22, l * 0.3), h: Math.min(14, d - 7) };
      cooktopPos = { x: l * 0.72, y: d / 2, w: Math.min(22, l * 0.3), h: Math.min(15, d - 7) };
    } else if (hasSink) {
      sinkPos = { x: l / 2, y: d / 2, w: Math.min(26, l * 0.5), h: Math.min(15, d - 7) };
    } else if (hasCooktop) {
      cooktopPos = { x: l / 2, y: d / 2, w: Math.min(26, l * 0.5), h: Math.min(15, d - 7) };
    }
  } else if (layout.shape === 'LShape') {
    const mainL = layout.dimensions.mainLength;
    const mainD = layout.dimensions.mainDepth;
    const returnL = layout.dimensions.returnLength;
    const returnD = layout.dimensions.returnDepth;

    // Sink placed on Main leg (horizontal run)
    if (layout.cutouts.sinkType !== 'None') {
      const availMain = mainL - returnD;
      sinkPos = {
        x: returnD + availMain * 0.5,
        y: mainD / 2,
        w: Math.min(22, availMain * 0.55),
        h: Math.min(14, mainD - 7),
      };
    }

    // Cooktop placed inside Return leg (vertical run)
    if (layout.cutouts.hasCooktop) {
      const availReturn = returnL - mainD;
      cooktopPos = {
        x: returnD / 2,
        y: mainD + availReturn * 0.5,
        w: Math.min(14, returnD - 7),
        h: Math.min(22, availReturn * 0.55),
      };
    }
  } else if (layout.shape === 'UShape') {
    const backL = layout.dimensions.backLength;
    const backD = layout.dimensions.backDepth;
    const leftL = layout.dimensions.leftLength;
    const leftD = layout.dimensions.leftDepth;
    const rightD = layout.dimensions.rightDepth;

    // Sink centered on Back wall leg
    if (layout.cutouts.sinkType !== 'None') {
      const availCenter = backL - leftD - rightD;
      sinkPos = {
        x: backL / 2,
        y: backD / 2,
        w: Math.min(22, Math.max(14, availCenter * 0.55)),
        h: Math.min(14, backD - 7),
      };
    }

    // Cooktop placed inside Left leg (vertical run)
    if (layout.cutouts.hasCooktop) {
      const availLeft = leftL - backD;
      cooktopPos = {
        x: leftD / 2,
        y: backD + availLeft * 0.5,
        w: Math.min(14, leftD - 7),
        h: Math.min(22, availLeft * 0.55),
      };
    }
  }

  return (
    <div className="canvas-container">
      <div className="canvas-legend">
        <span className="legend-item"><span className="legend-swatch finished"></span> Finished Edge</span>
        <span className="legend-item"><span className="legend-swatch wall"></span> Wall Edge</span>
        <span className="legend-item"><span className="legend-swatch splash"></span> Wall + Backsplash</span>
        <span className="legend-item"><span className="legend-swatch joined"></span> Joined Surface</span>
        <span className="legend-hint">Click edge or corner to toggle</span>
      </div>

      <svg
        viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxWidth} ${viewBoxHeight}`}
        className="counter-svg"
      >
        {/* Counter slab surface */}
        <polygon
          points={polygonPointsStr}
          className="counter-slab-polygon"
        />

        {/* Render edges */}
        {edgesWithCoords.map(({ edge, p1, p2, labelX, labelY }) => {
          const isSelected = selectedEdgeId === edge.id;
          let edgeClass = 'edge-finished';
          let badgeText = `${Math.round(edge.lengthInches * 10) / 10}"`;

          if (edge.type === 'Wall') {
            edgeClass = edge.hasBacksplash ? 'edge-wall-splash' : 'edge-wall';
            badgeText = edge.hasBacksplash ? `${Math.round(edge.lengthInches * 10) / 10}" +Splash` : `${Math.round(edge.lengthInches * 10) / 10}" Wall`;
          } else if (edge.type === 'Joined') {
            edgeClass = 'edge-joined';
            badgeText = `${Math.round(edge.lengthInches * 10) / 10}" Joined`;
          }

          // Compact proportional badge width
          const badgeWidth = Math.max(12, badgeText.length * 2.1 + 3);
          const badgeHeight = 6.0;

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

              {/* Edge dimension badge moved outside perimeter */}
              <g
                className="edge-badge-group"
                transform={`translate(${labelX}, ${labelY})`}
                onClick={() => onEdgeClick(edge.id)}
              >
                <rect
                  x={-badgeWidth / 2}
                  y={-badgeHeight / 2}
                  width={badgeWidth}
                  height={badgeHeight}
                  rx="3"
                  className={`edge-badge-bg ${isSelected ? 'selected' : ''}`}
                />
                <text
                  x="0"
                  y="1.1"
                  textAnchor="middle"
                  className="edge-badge-text"
                >
                  {badgeText}
                </text>
              </g>
            </g>
          );
        })}

        {/* Render outside corner handles - sleek size */}
        {geometry.corners.map((corner, i) => {
          const pt = points[i % points.length];
          if (!corner.isOutside) return null;

          const isRadius = corner.type === 'Radius';

          return (
            <g
              key={corner.id}
              transform={`translate(${pt.x}, ${pt.y})`}
              className="corner-group"
              onClick={() => onCornerClick(corner.id)}
            >
              <circle r="6" className="corner-hitbox" fill="transparent" />
              <circle
                r="3.2"
                className={`corner-handle ${isRadius ? 'radius' : 'square'}`}
              />
              <text
                x="0"
                y="1.1"
                textAnchor="middle"
                className="corner-handle-text"
              >
                {isRadius ? 'R' : 'S'}
              </text>
            </g>
          );
        })}

        {/* Sink cutout visualizer */}
        {sinkPos && (
          <g transform={`translate(${sinkPos.x}, ${sinkPos.y})`} className="cutout-sink">
            <rect
              x={-sinkPos.w / 2}
              y={-sinkPos.h / 2}
              width={sinkPos.w}
              height={sinkPos.h}
              rx={layout.cutouts.sinkType === 'Undermount' ? '2.5' : '1.5'}
              className="sink-basin"
            />
            {/* Drain circle */}
            <circle cx="0" cy="0" r="1.5" className="sink-drain" />
            {/* Faucet hole(s) */}
            <circle cx="0" cy={-sinkPos.h / 2 + 2} r="1" className="faucet-hole" />
            {layout.cutouts.faucetHoles > 1 && (
              <circle cx="2.5" cy={-sinkPos.h / 2 + 2} r="1" className="faucet-hole" />
            )}
            <text x="0" y={sinkPos.h / 2 - 2} textAnchor="middle" className="cutout-label">
              {layout.cutouts.sinkType === 'Undermount' ? 'Undermount' : 'Drop-in'}
            </text>
          </g>
        )}

        {/* Cooktop cutout visualizer */}
        {cooktopPos && (
          <g transform={`translate(${cooktopPos.x}, ${cooktopPos.y})`} className="cutout-cooktop">
            <rect
              x={-cooktopPos.w / 2}
              y={-cooktopPos.h / 2}
              width={cooktopPos.w}
              height={cooktopPos.h}
              rx="2"
              className="cooktop-body"
            />
            {/* Burners */}
            <circle cx={-cooktopPos.w * 0.25} cy={-cooktopPos.h * 0.25} r="1.8" className="cooktop-burner" />
            <circle cx={cooktopPos.w * 0.25} cy={-cooktopPos.h * 0.25} r="1.8" className="cooktop-burner" />
            <circle cx={-cooktopPos.w * 0.25} cy={cooktopPos.h * 0.25} r="1.8" className="cooktop-burner" />
            <circle cx={cooktopPos.w * 0.25} cy={cooktopPos.h * 0.25} r="1.8" className="cooktop-burner" />
            <text x="0" y={cooktopPos.h / 2 - 2} textAnchor="middle" className="cutout-label">
              Cooktop
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};