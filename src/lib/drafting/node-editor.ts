/**
 * Dooz Direct CAD Node & Bézier Curve Editor Helpers
 * Pure TypeScript SVG path manipulation matching Gemini Pattern Editor workflows:
 * - Anchor vertex dragging (keeps closed loops seamlessly joined)
 * - Cubic/Quadratic Bézier control handle dragging
 * - Straight-to-curve segment promotion (`L` -> `C`)
 * - Custom drawn internal/cut/fold style lines
 */

import { computePatternBounds, computeSeamAllowanceContours, parseSvgPath, type PathSegment } from './geometry';
import type { ConstructionLine, PatternGeometry } from '@/types/drafting';

export type CustomLineKind = 'INTERNAL' | 'CUT' | 'FOLD';

export interface CustomDrawnLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: CustomLineKind;
  label?: string;
}

export interface ContourNodeOverlay {
  contourIdx: number;
  anchors: Array<{ segIdx: number; x: number; y: number; segType: PathSegment['type'] }>;
  handles: Array<{
    segIdx: number;
    handleKey: 'c1' | 'c2';
    x: number;
    y: number;
    anchorX: number;
    anchorY: number;
  }>;
  straightSegments: Array<{
    segIdx: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }>;
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '0.0';
}

export function serializePathSegments(segments: PathSegment[]): string {
  const parts: string[] = [];
  for (const seg of segments) {
    if (seg.type === 'M') {
      parts.push(`M ${fmt(seg.to.x)} ${fmt(seg.to.y)}`);
    } else if (seg.type === 'L') {
      parts.push(`L ${fmt(seg.to.x)} ${fmt(seg.to.y)}`);
    } else if (seg.type === 'Q') {
      parts.push(`Q ${fmt(seg.c1.x)} ${fmt(seg.c1.y)}, ${fmt(seg.to.x)} ${fmt(seg.to.y)}`);
    } else if (seg.type === 'C') {
      parts.push(
        `C ${fmt(seg.c1.x)} ${fmt(seg.c1.y)}, ${fmt(seg.c2.x)} ${fmt(seg.c2.y)}, ${fmt(seg.to.x)} ${fmt(seg.to.y)}`
      );
    } else if (seg.type === 'Z') {
      parts.push('Z');
    }
  }
  return parts.join(' ');
}

export function extractContourNodeOverlay(d: string, contourIdx: number): ContourNodeOverlay {
  const segs = parseSvgPath(d);
  const anchors: ContourNodeOverlay['anchors'] = [];
  const handles: ContourNodeOverlay['handles'] = [];
  const straightSegments: ContourNodeOverlay['straightSegments'] = [];

  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  segs.forEach((seg, segIdx) => {
    if (seg.type === 'M') {
      curX = seg.to.x;
      curY = seg.to.y;
      startX = curX;
      startY = curY;
      anchors.push({ segIdx, x: curX, y: curY, segType: 'M' });
    } else if (seg.type === 'L') {
      straightSegments.push({ segIdx, x1: curX, y1: curY, x2: seg.to.x, y2: seg.to.y });
      curX = seg.to.x;
      curY = seg.to.y;
      anchors.push({ segIdx, x: curX, y: curY, segType: 'L' });
    } else if (seg.type === 'Q') {
      handles.push({
        segIdx,
        handleKey: 'c1',
        x: seg.c1.x,
        y: seg.c1.y,
        anchorX: curX,
        anchorY: curY,
      });
      curX = seg.to.x;
      curY = seg.to.y;
      anchors.push({ segIdx, x: curX, y: curY, segType: 'Q' });
    } else if (seg.type === 'C') {
      handles.push({
        segIdx,
        handleKey: 'c1',
        x: seg.c1.x,
        y: seg.c1.y,
        anchorX: curX,
        anchorY: curY,
      });
      handles.push({
        segIdx,
        handleKey: 'c2',
        x: seg.c2.x,
        y: seg.c2.y,
        anchorX: seg.to.x,
        anchorY: seg.to.y,
      });
      curX = seg.to.x;
      curY = seg.to.y;
      anchors.push({ segIdx, x: curX, y: curY, segType: 'C' });
    } else if (seg.type === 'Z') {
      curX = startX;
      curY = startY;
    }
  });

  return { contourIdx, anchors, handles, straightSegments };
}

/**
 * Moves an anchor vertex on a contour SVG path.
 * If moving the opening M point of a closed path whose final segment lands on it,
 * keeps that closing endpoint synchronized so the contour stays closed.
 */
export function moveContourAnchor(d: string, segIdx: number, nextX: number, nextY: number): string {
  const segs = parseSvgPath(d);
  const target = segs[segIdx];
  if (!target || target.type === 'Z') return d;

  const oldX = target.to.x;
  const oldY = target.to.y;
  const dx = nextX - oldX;
  const dy = nextY - oldY;

  target.to.x = nextX;
  target.to.y = nextY;

  // Keep coincident closing endpoint of closed loops welded to opening M vertex
  if (segIdx === 0 && target.type === 'M') {
    for (let i = segs.length - 1; i >= 1; i--) {
      const s = segs[i];
      if (s.type === 'Z') continue;
      if (Math.hypot(s.to.x - oldX, s.to.y - oldY) < 0.8) {
        s.to.x = nextX;
        s.to.y = nextY;
        if (s.type === 'C') {
          s.c2.x += dx;
          s.c2.y += dy;
        }
      }
      break;
    }
  }

  // Also check if last explicit segment before Z was dragged — weld back to M
  if (segIdx > 0 && segs[0]?.type === 'M' && segs[0].to) {
    const start = segs[0].to;
    if (Math.hypot(oldX - start.x, oldY - start.y) < 0.8) {
      start.x = nextX;
      start.y = nextY;
    }
  }

  // Shift adjacent control handles with their parent anchor for natural CAD feel
  if (target.type === 'C') {
    target.c2.x += dx;
    target.c2.y += dy;
  }
  const nextSeg = segs[segIdx + 1];
  if (nextSeg && (nextSeg.type === 'C' || nextSeg.type === 'Q')) {
    nextSeg.c1.x += dx;
    nextSeg.c1.y += dy;
  }

  return serializePathSegments(segs);
}

export function moveContourHandle(
  d: string,
  segIdx: number,
  handleKey: 'c1' | 'c2',
  nextX: number,
  nextY: number
): string {
  const segs = parseSvgPath(d);
  const target = segs[segIdx];
  if (!target) return d;

  if (target.type === 'Q' && handleKey === 'c1') {
    target.c1.x = nextX;
    target.c1.y = nextY;
  } else if (target.type === 'C') {
    if (handleKey === 'c1') {
      target.c1.x = nextX;
      target.c1.y = nextY;
    } else {
      target.c2.x = nextX;
      target.c2.y = nextY;
    }
  }

  return serializePathSegments(segs);
}

/**
 * Promotes a straight `L` segment into a smooth Cubic Bézier (`C`) curve
 * with control handles placed at 1/3 and 2/3 along the chord.
 */
export function promoteLineSegmentToCurve(d: string, segIdx: number): string {
  const segs = parseSvgPath(d);
  const target = segs[segIdx];
  if (!target || target.type !== 'L') return d;

  // Locate preceding point
  let prevX = 0;
  let prevY = 0;
  for (let i = segIdx - 1; i >= 0; i--) {
    const s = segs[i];
    if (s.type !== 'Z') {
      prevX = s.to.x;
      prevY = s.to.y;
      break;
    }
  }

  const dx = target.to.x - prevX;
  const dy = target.to.y - prevY;
  // Slightly offset handles perpendicular (~6mm) so curvature is immediately discoverable
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = (-dy / len) * Math.min(12, len * 0.1);
  const ny = (dx / len) * Math.min(12, len * 0.1);

  segs[segIdx] = {
    type: 'C',
    c1: { x: prevX + dx / 3 + nx, y: prevY + dy / 3 + ny } as any,
    c2: { x: prevX + (2 * dx) / 3 + nx, y: prevY + (2 * dy) / 3 + ny } as any,
    to: target.to,
  };

  return serializePathSegments(segs);
}

const CUSTOM_LINE_LABEL_FA: Record<CustomLineKind, string> = {
  INTERNAL: 'خط طراحی داخلی',
  CUT: 'خط برش / چاک',
  FOLD: 'خط تا / پیلی',
};

/**
 * Merges user-edited Bézier contours and user-drawn custom lines onto a drafted pattern,
 * recomputing seam allowances and bounding boxes so exports and nesting reflect edits.
 */
export function applyCustomCanvasEdits(
  baseDraft: PatternGeometry,
  customContours: Record<number, string>,
  customLines: CustomDrawnLine[]
): PatternGeometry {
  const hasContourEdits = Object.keys(customContours).length > 0;
  const hasLineEdits = customLines.length > 0;
  if (!hasContourEdits && !hasLineEdits) {
    return baseDraft;
  }

  const contours = (baseDraft.contours || []).map((d, idx) => customContours[idx] ?? d);
  const saCm = Number(baseDraft.seamAllowanceCm || 0);
  const seamAllowanceContours = hasContourEdits
    ? computeSeamAllowanceContours(contours, saCm)
    : baseDraft.seamAllowanceContours;

  const extraLines: ConstructionLine[] = customLines.map((ln) => ({
    from: { x: ln.x1, y: ln.y1 },
    to: { x: ln.x2, y: ln.y2 },
    type: ln.kind === 'CUT' ? 'axis' : 'guide',
    customKind: ln.kind,
    label: ln.label || CUSTOM_LINE_LABEL_FA[ln.kind],
  }));

  const constructionLines = [...(baseDraft.constructionLines || []), ...extraLines];
  const bounds = computePatternBounds({
    contours,
    seamAllowanceContours,
    points: baseDraft.points,
    constructionLines,
  });

  return {
    ...baseDraft,
    contours,
    seamAllowanceContours,
    constructionLines,
    boundingBox: {
      minX: bounds.minX,
      minY: bounds.minY,
      width: Math.max(100, bounds.width),
      height: Math.max(100, bounds.height),
    },
  };
}
