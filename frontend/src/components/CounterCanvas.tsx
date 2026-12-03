import React, { useEffect, useRef, useState } from 'react';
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 700,
    height: 440,
  });

  // Size the SVG dynamically from its container via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width > 0) {
          // Responsive dynamic height
          const dynamicHeight = Math.max(280, Math.min(520, Math.round(width * 0.58)));
          setContainerSize({
            width: Math.round(width),
            height: dynamicHeight,
          });
        }
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!geometry || geometry.polygonPoints.length === 0) {
    return (
      <div ref={containerRef} className="canvas-container">
        <div className="canvas-placeholder">Drawing counter shape…</div>
      </div>
    );
  }

  const { width: CANVAS_W, height: CANVAS_H } = containerSize;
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

  // Pre-calculate badge text and bounds to allocate exact dynamic margins
  const edgeMeta = geometry.edges.map((edge, index) => {
    const p1Inches = points[index % points.length];
    const p2Inches = points[(index + 1) % points.length];
    const dx = p2Inches.x - p1Inches.x;
    const dy = p2Inches.y - p1Inches.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;

    // Outward normal in counter coordinate space (clockwise polygon)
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

    const isCompact = CANVAS_W < 460;
    const badgeWidth = Math.max(isCompact ? 44 : 50, badgeText.length * (isCompact ? 7.4 : 8) + (isCompact ? 12 : 14));
    const badgeHeight = isCompact ? 22 : 24;

    return {
      edge,
      p1Inches,
      p2Inches,
      normX,
      normY,
      badgeText,
      badgeWidth,
      badgeHeight,
      edgeClass,
    };
  });

  // Calculate exact clearance required on each side so badges never clip outside viewBox
  const edgeClearancePad = CANVAS_W < 460 ? 15 : 20;
  let leftClearance = 55;
  let rightClearance = 55;
  let topClearance = 42;
  let bottomClearance = 42;

  for (const m of edgeMeta) {
    if (m.normX < -0.4) {
      leftClearance = Math.max(leftClearance, m.badgeWidth + edgeClearancePad);
    } else if (m.normX > 0.4) {
      rightClearance = Math.max(rightClearance, m.badgeWidth + edgeClearancePad);
    }
    if (m.normY < -0.4) {
      topClearance = Math.max(topClearance, m.badgeHeight + edgeClearancePad);
    } else if (m.normY > 0.4) {
      bottomClearance = Math.max(bottomClearance, m.badgeHeight + edgeClearancePad);
    }
  }

  const AVAIL_W = Math.max(60, CANVAS_W - leftClearance - rightClearance);
  const AVAIL_H = Math.max(60, CANVAS_H - topClearance - bottomClearance);

  // Uniform scale so 1 screen unit = 1 on-screen CSS pixel
  const scale = Math.min(AVAIL_W / counterWidth, AVAIL_H / counterHeight);

  // Center counter within the dynamic clearance bounds
  const drawnW = counterWidth * scale;
  const drawnH = counterHeight * scale;
  const offsetX = leftClearance + (AVAIL_W - drawnW) / 2;
  const offsetY = topClearance + (AVAIL_H - drawnH) / 2;

  const toScreenX = (xInches: number) => offsetX + (xInches - minX) * scale;
  const toScreenY = (yInches: number) => offsetY + (yInches - minY) * scale;

  // Screen coordinates for counter slab polygon
  const screenPoints = points.map((p) => ({
    x: toScreenX(p.x),
    y: toScreenY(p.y),
  }));
  const polygonPointsStr = screenPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // Precompute non-overlapping Y positions for U-shape inner cavity labels
  const uInnerYMap = new Map<string, number>();
  if (layout.shape === 'UShape') {
    const backIdx = edgeMeta.findIndex((m) => m.edge.id.includes('back-inner'));
    const leftIdx = edgeMeta.findIndex((m) => m.edge.id.includes('left-inner'));
    const rightIdx = edgeMeta.findIndex((m) => m.edge.id.includes('right-inner'));

    if (backIdx !== -1 && leftIdx !== -1 && rightIdx !== -1) {
      const backM = edgeMeta[backIdx];
      const leftM = edgeMeta[leftIdx];
      const rightM = edgeMeta[rightIdx];

      const backP1 = screenPoints[backIdx % screenPoints.length];
      const leftP1 = screenPoints[leftIdx % screenPoints.length];
      const leftP2 = screenPoints[(leftIdx + 1) % screenPoints.length];
      const rightP1 = screenPoints[rightIdx % screenPoints.length];
      const rightP2 = screenPoints[(rightIdx + 1) % screenPoints.length];

      const yTop = backP1.y;
      const cavityWidthPx = Math.abs(rightP1.x - leftP1.x);
      const leftInnerLenPx = Math.abs(leftP2.y - leftP1.y);
      const rightInnerLenPx = Math.abs(rightP1.y - rightP2.y);

      const backY = yTop + backM.badgeHeight / 2 + 6;
      const backBottom = yTop + backM.badgeHeight + 6;
      uInnerYMap.set(backM.edge.id, backY);

      const fitsSideBySide = cavityWidthPx >= leftM.badgeWidth + rightM.badgeWidth + 32;
      if (fitsSideBySide) {
        uInnerYMap.set(
          leftM.edge.id,
          Math.max(backBottom + 8 + leftM.badgeHeight / 2, yTop + leftInnerLenPx * 0.48)
        );
        uInnerYMap.set(
          rightM.edge.id,
          Math.max(backBottom + 8 + rightM.badgeHeight / 2, yTop + rightInnerLenPx * 0.68)
        );
      } else {
        // Stack shorter inner leg above longer inner leg with crisp vertical gap
        const shorterFirst = rightInnerLenPx <= leftInnerLenPx;
        const firstM = shorterFirst ? rightM : leftM;
        const secondM = shorterFirst ? leftM : rightM;
        const row1Y = backBottom + 6 + firstM.badgeHeight / 2;
        const row2Y = row1Y + firstM.badgeHeight / 2 + 6 + secondM.badgeHeight / 2;
        uInnerYMap.set(firstM.edge.id, row1Y);
        uInnerYMap.set(secondM.edge.id, row2Y);
      }
    }
  }

  // Compute final screen positions for edges and badges
  const edgesWithCoords = edgeMeta.map((m, index) => {
    const p1 = screenPoints[index % screenPoints.length];
    const p2 = screenPoints[(index + 1) % screenPoints.length];
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;

    const isVertical = Math.abs(m.normX) > 0.6;
    const isHorizontal = Math.abs(m.normY) > 0.6;

    let labelX = midX;
    let labelY = midY;

    // Special staggering for U-shape inner cavity to prevent label collisions on mobile
    const isUShape = layout.shape === 'UShape';
    const isUInnerBack = isUShape && m.edge.id.includes('back-inner');
    const isULeftInner = isUShape && m.edge.id.includes('left-inner');
    const isURightInner = isUShape && m.edge.id.includes('right-inner');
    const innerPadX = CANVAS_W < 460 ? 8 : 10;

    if (isUInnerBack) {
      labelX = midX;
      labelY = uInnerYMap.get(m.edge.id) ?? (midY + m.badgeHeight / 2 + 6);
    } else if (isULeftInner) {
      labelX = midX + m.badgeWidth / 2 + innerPadX;
      labelY = uInnerYMap.get(m.edge.id) ?? (p1.y + (p2.y - p1.y) * 0.48);
    } else if (isURightInner) {
      labelX = midX - (m.badgeWidth / 2 + innerPadX);
      labelY = uInnerYMap.get(m.edge.id) ?? (p2.y + (p1.y - p2.y) * 0.68);
    } else if (isVertical) {
      const clearance = CANVAS_W < 460 ? 12 : 16;
      labelX = midX + Math.sign(m.normX) * (m.badgeWidth / 2 + clearance);
      labelY = midY;
    } else if (isHorizontal) {
      const clearance = CANVAS_W < 460 ? 12 : 14;
      labelX = midX;
      labelY = midY + Math.sign(m.normY) * (m.badgeHeight / 2 + clearance);
    } else {
      const clearance = 15;
      labelX = midX + m.normX * (Math.max(m.badgeWidth, m.badgeHeight) / 2 + clearance);
      labelY = midY + m.normY * (Math.max(m.badgeWidth, m.badgeHeight) / 2 + clearance);
    }

    return {
      edge: m.edge,
      p1,
      p2,
      labelX,
      labelY,
      badgeWidth: m.badgeWidth,
      badgeHeight: m.badgeHeight,
      badgeText: m.badgeText,
      edgeClass: m.edgeClass,
    };
  });

  // Use server-evaluated cutout placements when available, falling back to local calculation
  let sinkPos: { x: number; y: number; w: number; h: number } | null = geometry.sinkPlacement ?? null;
  let cooktopPos: { x: number; y: number; w: number; h: number } | null = geometry.cooktopPlacement ?? null;

  if (!sinkPos && !cooktopPos && (layout.cutouts.sinkType !== 'None' || layout.cutouts.hasCooktop)) {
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

  // 3. Hide the sink name and cooktop name when it doesn't fit (e.g. at 390px viewport)
  const showSinkName =
    sinkScreen !== null &&
    CANVAS_W >= 460 &&
    sinkScreen.w >= 68 &&
    sinkScreen.h >= 38;

  const showCooktopName =
    cooktopScreen !== null &&
    CANVAS_W >= 460 &&
    cooktopScreen.w >= 64 &&
    cooktopScreen.h >= 38;

  // Legend logic: show Joined only when used
  const hasJoined = geometry.edges.some((e) => e.type === 'Joined');

  return (
    <div ref={containerRef} className="canvas-container">
      {/* Legend with S & R explanation, and Joined only when used */}
      <div className="canvas-legend">
        <span className="legend-item">
          <span className="legend-swatch finished"></span> Finished Edge
        </span>
        <span className="legend-item">
          <span className="legend-swatch wall"></span> Wall Edge
        </span>
        <span className="legend-item">
          <span className="legend-swatch splash"></span> Wall + Backsplash
        </span>
        {hasJoined && (
          <span className="legend-item">
            <span className="legend-swatch joined"></span> Joined Surface
          </span>
        )}
        <span className="legend-item">
          <span className="legend-handle-pill square">S</span> Square Corner
        </span>
        <span className="legend-item">
          <span className="legend-handle-pill radius">R</span> Radius Corner
        </span>
      </div>

      <svg
        width="100%"
        height={CANVAS_H}
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        className="counter-svg"
      >
        {/* Counter slab surface */}
        <polygon points={polygonPointsStr} className="counter-slab-polygon" />

        {/* Render edges */}
        {edgesWithCoords.map(
          ({ edge, p1, p2, labelX, labelY, badgeWidth, badgeHeight, badgeText, edgeClass }) => {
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

                {/* Wide invisible click target (28px hit area >= 24px) */}
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  strokeWidth="28"
                  stroke="transparent"
                  className="edge-hitbox"
                  onClick={() => onEdgeClick(edge.id)}
                />

                {/* Edge dimension badge (clickable >= 24px) */}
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
                  <text x="0" y="4" textAnchor="middle" className="edge-badge-text">
                    {badgeText}
                  </text>
                </g>
              </g>
            );
          }
        )}

        {/* Render outside corner handles (click target 28px >= 24px) */}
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
              {/* Hitbox with 28px diameter (r=14) */}
              <circle r="14" className="corner-hitbox" fill="transparent" />
              <circle r="11" className={`corner-handle ${isRadius ? 'radius' : 'square'}`} />
              <text x="0" y="4" textAnchor="middle" className="corner-handle-text">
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
            {/* Hide label if it doesn't fit */}
            {showSinkName && (
              <text x="0" y={sinkScreen.h / 2 - 4} textAnchor="middle" className="cutout-label">
                {layout.cutouts.sinkType === 'Undermount' ? 'Undermount' : 'Drop-in'}
              </text>
            )}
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
            <circle
              cx={-cooktopScreen.w * 0.25}
              cy={-cooktopScreen.h * 0.25}
              r={Math.min(7, cooktopScreen.w * 0.15)}
              className="cooktop-burner"
            />
            <circle
              cx={cooktopScreen.w * 0.25}
              cy={-cooktopScreen.h * 0.25}
              r={Math.min(7, cooktopScreen.w * 0.15)}
              className="cooktop-burner"
            />
            <circle
              cx={-cooktopScreen.w * 0.25}
              cy={cooktopScreen.h * 0.25}
              r={Math.min(7, cooktopScreen.w * 0.15)}
              className="cooktop-burner"
            />
            <circle
              cx={cooktopScreen.w * 0.25}
              cy={cooktopScreen.h * 0.25}
              r={Math.min(7, cooktopScreen.w * 0.15)}
              className="cooktop-burner"
            />
            {/* Hide label if it doesn't fit */}
            {showCooktopName && (
              <text x="0" y={cooktopScreen.h / 2 - 4} textAnchor="middle" className="cutout-label">
                Cooktop
              </text>
            )}
          </g>
        )}
      </svg>
    </div>
  );
};
