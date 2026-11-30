import React from 'react';
import type { CounterLayout, EvaluatedGeometry } from '../api';

interface CounterCanvasProps {
  layout: CounterLayout;
  geometry: EvaluatedGeometry | null;
  onEdgeClick: (edgeId: string) => void;
  onCornerClick: (cornerId: string) => void;
  selectedEdgeId?: string | null;
}

const CANVAS_W = 800;
const CANVAS_H = 500;
const MARGIN_X = 72;
const MARGIN_Y = 55;
const AVAIL_W = CANVAS_W - 2 * MARGIN_X;
const AVAIL_H = CANVAS_H - 2 * MARGIN_Y;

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

  // Bounding box in counter inches
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const counterWidth = Math.max(1, maxX - minX);
  const counterHeight = Math.max(1, maxY - minY);

  // Uniform scale to fit the available canvas space
  const scale = Math.min(AVAIL_W / counterWidth, AVAIL_H / counterHeight);

  // Center counter in canvas
  const drawnW = counterWidth * scale;
  const drawnH = counterHeight * scale;
  const offsetX = MARGIN_X + (AVAIL_W - drawnW) / 2;
  const offsetY = MARGIN_Y + (AVAIL_H - drawnH) / 2;

  const toScreenX = (xInches: number) => offsetX + (xInches - minX) * scale;
  const toScreenY = (yInches: number) => offsetY + (yInches - minY) * scale;

  // Polygon in screen coordinates
  const screenPoints = points.map((p) => ({
    x: toScreenX(p.x),
    y: toScreenY(p.y),
  }));
  const polygonPointsStr = screenPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // Compute screen coordinates for edges, outward normals, and label positions
  const edgesWithCoords = geometry.edges.map((edge, index) => {
    const p1 = screenPoints[index % screenPoints.length];
    const p2 = screenPoints[(index + 1) % screenPoints.length];
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;

    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;

    // Outward normal in SVG (clockwise polygon with Y down):
    // Travel: (dx, dy) -> Perpendicular pointing left/outward: (dy / len, -dx / len)
    const normX = dy / len;
    const normY = -dx / len;

    let badgeText = `${Math.round(edge.lengthInches * 10) / 10}"`;
    let edgeClass = 'edge-finished';

    if (edge.type === 'Wall') {
      edgeClass = edge.hasBacksplash ? 'edge-wall-splash' : 'edge-wall';
      badgeText = edge.hasBacksplash
        ? `${Math.round(edge.lengthInches * 10) / 10}" +Splash`
        : `${Math.round(edge.lengthInches * 10) / 10}" Wall`;
    } else if (edge.type === 'Joined') {
      edgeClass = 'edge-joined';
      badgeText = `${Math.round(edge.lengthInches * 10) / 10}" Joined`;
    }

    // Fixed consistent badge size in screen units
    const badgeWidth = Math.max(48, badgeText.length * 7.8 + 14);
    const badgeHeight = 22;

    // Keep vertical edge labels completely clear of the edge:
    // If the edge is vertical (|normX| > 0.6), offset horizontally by (badgeWidth / 2 + 14)
    // If horizontal (|normY| > 0.6), offset vertically by (badgeHeight / 2 + 14)
    const isVertical = Math.abs(normX) > 0.6;
    const isHorizontal = Math.abs(normY) > 0.6;

    let labelX = midX;
    let labelY = midY;

    if (isVertical) {
      const clearance = 14;
      labelX = midX + Math.sign(normX) * (badgeWidth / 2 + clearance);
      labelY = midY;
    } else if (isHorizontal) {
      const clearance = 14;
      labelX = midX;
      labelY = midY + Math.sign(normY) * (badgeHeight / 2 + clearance);
    } else {
      const clearance = 14;
      labelX = midX + normX * (Math.max(badgeWidth, badgeHeight) / 2 + clearance);
      labelY = midY + normY * (Math.max(badgeWidth, badgeHeight) / 2 + clearance);
    }

    return {
      edge,
      p1,
      p2,
      labelX,
      labelY,
      badgeWidth,
      badgeHeight,
      badgeText,
      edgeClass,
    };
  });

  // Calculate cutouts in counter inches then convert to screen space
  let sinkPos: { x: number; y: number; w: number; h: number } | null = null;
  let cooktopPos: { x: number; y: number; w: number; h: number } | null = null;

  if (layout.shape === 'Rectangle') {
    const l = layout.dimensions.length;
    const d = layout.dimensions.depth;
    const hasSink = layout.cutouts.sinkType !== 'None';
    const hasCooktop = layout.cutouts.hasCooktop;

    if (hasSink && hasCooktop) {
      sinkPos = { x: l * 0.28, y: d / 2, w: Math.min(22, l * 0.3), h: Math.min(14, d - 6) };
      cooktopPos = { x: l * 0.72, y: d / 2, w: Math.min(22, l * 0.3), h: Math.min(15, d - 6) };
    } else if (hasSink) {
      sinkPos = { x: l / 2, y: d / 2, w: Math.min(26, l * 0.5), h: Math.min(15, d - 6) };
    } else if (hasCooktop) {
      cooktopPos = { x: l / 2, y: d / 2, w: Math.min(26, l * 0.5), h: Math.min(15, d - 6) };
    }
  } else if (layout.shape === 'LShape') {
    const mainL = layout.dimensions.mainLength;
    const mainD = layout.dimensions.mainDepth;
    const returnL = layout.dimensions.returnLength;
    const returnD = layout.dimensions.returnDepth;

    if (layout.cutouts.sinkType !== 'None') {
      const availMain = mainL - returnD;
      sinkPos = {
        x: returnD + availMain * 0.5,
        y: mainD / 2,
        w: Math.min(22, availMain * 0.55),
        h: Math.min(14, mainD - 6),
      };
    }

    if (layout.cutouts.hasCooktop) {
      const availReturn = returnL - mainD;
      cooktopPos = {
        x: returnD / 2,
        y: mainD + availReturn * 0.5,
        w: Math.min(14, returnD - 6),
        h: Math.min(22, availReturn * 0.55),
      };
    }
  } else if (layout.shape === 'UShape') {
    const backL = layout.dimensions.backLength;
    const backD = layout.dimensions.backDepth;
    const leftL = layout.dimensions.leftLength;
    const leftD = layout.dimensions.leftDepth;
    const rightD = layout.dimensions.rightDepth;

    if (layout.cutouts.sinkType !== 'None') {
      const availCenter = backL - leftD - rightD;
      sinkPos = {
        x: backL / 2,
        y: backD / 2,
        w: Math.min(22, Math.max(14, availCenter * 0.55)),
        h: Math.min(14, backD - 6),
      };
    }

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

  // Convert cutouts to screen pixels
  const sinkScreen = sinkPos
    ? {
        x: toScreenX(sinkPos.x),
        y: toScreenY(sinkPos.y),
        w: Math.max(24, sinkPos.w * scale),
        h: Math.max(16, sinkPos.h * scale),
      }
    : null;

  const cooktopScreen = cooktopPos
    ? {
        x: toScreenX(cooktopPos.x),
        y: toScreenY(cooktopPos.y),
        w: Math.max(24, cooktopPos.w * scale),
        h: Math.max(16, cooktopPos.h * scale),
      }
    : null;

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
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        className="counter-svg"
      >
        {/* Counter slab surface */}
        <polygon
          points={polygonPointsStr}
          className="counter-slab-polygon"
        />

        {/* Render edges */}
        {edgesWithCoords.map(({ edge, p1, p2, labelX, labelY, badgeWidth, badgeHeight, badgeText, edgeClass }) => {
          const isSelected = selectedEdgeId === edge.id;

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
                transform={`translate(${labelX}, ${labelY})`}
                onClick={() => onEdgeClick(edge.id)}
              >
                <rect
                  x={-badgeWidth / 2}
                  y={-badgeHeight / 2}
                  width={badgeWidth}
                  height={badgeHeight}
                  rx="4"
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

        {/* Render outside corner handles - consistent on-screen size */}
        {geometry.corners.map((corner, i) => {
          const pt = screenPoints[i % screenPoints.length];
          if (!corner.isOutside) return null;

          const isRadius = corner.type === 'Radius';

          return (
            <g
              key={corner.id}
              transform={`translate(${pt.x}, ${pt.y})`}
              className="corner-group"
              onClick={() => onCornerClick(corner.id)}
            >
              <circle r="18" className="corner-hitbox" fill="transparent" />
              <circle
                r="10"
                className={`corner-handle ${isRadius ? 'radius' : 'square'}`}
              />
              <text
                x="0"
                y="3.5"
                textAnchor="middle"
                className="corner-handle-text"
              >
                {isRadius ? 'R' : 'S'}
              </text>
            </g>
          );
        })}

        {/* Sink cutout visualizer */}
        {sinkScreen && (
          <g transform={`translate(${sinkScreen.x}, ${sinkScreen.y})`} className="cutout-sink">
            <rect
              x={-sinkScreen.w / 2}
              y={-sinkScreen.h / 2}
              width={sinkScreen.w}
              height={sinkScreen.h}
              rx={layout.cutouts.sinkType === 'Undermount' ? '6' : '3'}
              className="sink-basin"
            />
            {/* Drain circle */}
            <circle cx="0" cy="0" r="4.5" className="sink-drain" />
            {/* Faucet hole(s) */}
            <circle cx="0" cy={-sinkScreen.h / 2 + 5} r="3" className="faucet-hole" />
            {layout.cutouts.faucetHoles > 1 && (
              <circle cx="8" cy={-sinkScreen.h / 2 + 5} r="3" className="faucet-hole" />
            )}
            <text x="0" y={sinkScreen.h / 2 - 4} textAnchor="middle" className="cutout-label">
              {layout.cutouts.sinkType === 'Undermount' ? 'Undermount' : 'Drop-in'}
            </text>
          </g>
        )}

        {/* Cooktop cutout visualizer */}
        {cooktopScreen && (
          <g transform={`translate(${cooktopScreen.x}, ${cooktopScreen.y})`} className="cutout-cooktop">
            <rect
              x={-cooktopScreen.w / 2}
              y={-cooktopScreen.h / 2}
              width={cooktopScreen.w}
              height={cooktopScreen.h}
              rx="4"
              className="cooktop-body"
            />
            {/* Burners */}
            <circle cx={-cooktopScreen.w * 0.25} cy={-cooktopScreen.h * 0.25} r={Math.min(7, cooktopScreen.w * 0.15)} className="cooktop-burner" />
            <circle cx={cooktopScreen.w * 0.25} cy={-cooktopScreen.h * 0.25} r={Math.min(7, cooktopScreen.w * 0.15)} className="cooktop-burner" />
            <circle cx={-cooktopScreen.w * 0.25} cy={cooktopScreen.h * 0.25} r={Math.min(7, cooktopScreen.w * 0.15)} className="cooktop-burner" />
            <circle cx={cooktopScreen.w * 0.25} cy={cooktopScreen.h * 0.25} r={Math.min(7, cooktopScreen.w * 0.15)} className="cooktop-burner" />
            <text x="0" y={cooktopScreen.h / 2 - 4} textAnchor="middle" className="cutout-label">
              Cooktop
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
