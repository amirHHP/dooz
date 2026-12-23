'use client';

import React, { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Square,
  Tag,
  Layers,
  Bookmark,
  Grid3X3,
  Info,
  X,
  Ruler,
  Move,
  Hand,
  RotateCcw,
  PenTool,
  Spline,
  Trash2,
} from 'lucide-react';
import { calculateA4Tiling, computePatternBounds, sampleSvgPath } from '@/lib/drafting';
import { getGradingRulesTable, type GradedSizeLayer } from '@/lib/drafting/grading';
import {
  extractContourNodeOverlay,
  moveContourAnchor,
  moveContourHandle,
  promoteLineSegmentToCurve,
  type CustomDrawnLine,
  type CustomLineKind,
} from '@/lib/drafting/node-editor';
import { PatternGeometry } from '@/types/drafting';
import { toPersianDigits } from '@/lib/format';
import { resolvePointLabel, StudioMode } from './constants';

export interface StudioCanvasProps {
  draftResult: PatternGeometry;
  studioMode: StudioMode;
  currentStepIndex: number;
  showAll: boolean;
  activeElements?: string[];
  showA4Tiling: boolean;
  onToggleA4Tiling: () => void;
  seamAllowanceCm: number;
  showGradingNest?: boolean;
  onToggleGradingNest?: () => void;
  gradingLayers?: GradedSizeLayer[];
  gradingGirthStepCm?: number;
  onChangeGradingGirthStep?: (stepCm: number) => void;
  onUpdateContour?: (contourIdx: number, nextPath: string) => void;
  onResetCustomContours?: () => void;
  hasCustomContours?: boolean;
  customLines?: CustomDrawnLine[];
  onAddCustomLine?: (line: CustomDrawnLine) => void;
  onRemoveCustomLine?: (id: string) => void;
  onClearCustomLines?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

type InspectedItem =
  | {
      kind: 'POINT';
      id: string;
      label: string;
      xMm: number;
      yMm: number;
      stepTitle?: string;
      values?: Record<string, string | number>;
    }
  | {
      kind: 'LINE';
      idx: number;
      label: string;
      lengthCm: number;
      typeLabel: string;
      stepTitle?: string;
    }
  | {
      kind: 'NOTCH';
      idx: number;
      label: string;
      xMm: number;
      yMm: number;
    };

interface LabelRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function rectsOverlap(a: LabelRect, b: LabelRect, margin = 2): boolean {
  return !(
    a.x2 + margin < b.x1 ||
    a.x1 - margin > b.x2 ||
    a.y2 + margin < b.y1 ||
    a.y1 - margin > b.y2
  );
}

export function StudioCanvas({
  draftResult,
  studioMode,
  currentStepIndex,
  showAll,
  activeElements = [],
  showA4Tiling,
  onToggleA4Tiling,
  seamAllowanceCm,
  showGradingNest = false,
  onToggleGradingNest,
  gradingLayers = [],
  gradingGirthStepCm = 4,
  onChangeGradingGirthStep,
  onUpdateContour,
  onResetCustomContours,
  hasCustomContours = false,
  customLines = [],
  onAddCustomLine,
  onRemoveCustomLine,
  onClearCustomLines,
  isFullscreen = false,
  onToggleFullscreen,
}: StudioCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 820, height: 600 });
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Interactive CAD Tool Mode: PAN / EDIT_NODES / DRAW_LINE / MEASURE / MOVE_PIECE
  const [canvasTool, setCanvasTool] = useState<
    'PAN' | 'EDIT_NODES' | 'DRAW_LINE' | 'MEASURE' | 'MOVE_PIECE'
  >('PAN');
  const [measureA, setMeasureA] = useState<{ x: number; y: number; snapped?: boolean } | null>(null);
  const [measureB, setMeasureB] = useState<{ x: number; y: number; snapped?: boolean } | null>(null);
  const [measurePinned, setMeasurePinned] = useState(false);
  const [drawLineKind, setDrawLineKind] = useState<CustomLineKind>('INTERNAL');
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCursor, setDrawCursor] = useState<{ x: number; y: number } | null>(null);
  const [snapPreview, setSnapPreview] = useState<{ x: number; y: number } | null>(null);
  const [pieceOffsets, setPieceOffsets] = useState<Record<number, { dx: number; dy: number }>>({});
  const [showGradingTable, setShowGradingTable] = useState(false);
  const nodeDragRef = useRef<{
    contourIdx: number;
    segIdx: number;
    kind: 'ANCHOR' | 'HANDLE';
    handleKey?: 'c1' | 'c2';
  } | null>(null);
  const pieceDragRef = useRef<{
    idx: number;
    startClientX: number;
    startClientY: number;
    startDx: number;
    startDy: number;
    mmPerPx: number;
  } | null>(null);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);

  // Educational & layer toggles
  const [showInitialFrame, setShowInitialFrame] = useState(true);
  const [showRefLines, setShowRefLines] = useState(true);
  const [showPanelBadges, setShowPanelBadges] = useState(true);
  const [showPointLabels, setShowPointLabels] = useState(true);

  // Interactive corner inspector state
  const [hoveredItem, setHoveredItem] = useState<InspectedItem | null>(null);
  const [pinnedItem, setPinnedItem] = useState<InspectedItem | null>(null);

  const isCutReady = studioMode === 'CUT_READY';
  const activeInspected = pinnedItem ?? hoveredItem;

  // Measure canvas container for accurate 1:1 pan tracking and dynamic typography scaling
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 100 && height > 100) {
          setContainerSize({ width, height });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clampZoom = useCallback((k: number) => {
    if (!Number.isFinite(k)) return 1.0;
    return Math.min(5.0, Math.max(0.2, Number(k)));
  }, []);

  // Attach non-passive wheel listener so scrolling zooms smoothly without scrolling page
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomDelta = -e.deltaY * 0.0015;
      setZoom((prev) => clampZoom(prev + zoomDelta));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [clampZoom]);

  const resetView = useCallback(() => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  }, []);

  // Reset inspector selection & transient tool anchors when block or mode changes
  useEffect(() => {
    setPinnedItem(null);
    setHoveredItem(null);
    setPieceOffsets({});
    setMeasureA(null);
    setMeasureB(null);
    setMeasurePinned(false);
    setDrawStart(null);
    setDrawCursor(null);
  }, [draftResult?.blockType, studioMode]);

  const points = draftResult?.points || {};
  const steps = draftResult?.steps || [];
  const constructionLines = draftResult?.constructionLines || [];
  const hasFrameLinesInResult = constructionLines.some((l) => l.type === 'frame');

  // Detect pattern block type
  const detectedBlockType = useMemo(() => {
    if (draftResult?.blockType) {
      return String(draftResult.blockType).toUpperCase();
    }
    if (points.crownApex || points.wristBack || points.elbowBack) return 'SLEEVE';
    if (points.crotchFront || points.frontCrotchTip || points.frontCreaseWaist) return 'TROUSER';
    if (points.nape || points.bustApex || points.sideSeamUnderarm) return 'BODICE';
    return 'SKIRT';
  }, [draftResult?.blockType, points]);

  // Exact pattern bounds matching exportA4TiledPdf and Sidebar
  const effectiveBB = useMemo(() => {
    const bounds = computePatternBounds(draftResult);
    return {
      minX: bounds.minX,
      minY: bounds.minY,
      maxX: bounds.maxX,
      maxY: bounds.maxY,
      width: Math.max(100, bounds.width),
      height: Math.max(100, bounds.height),
    };
  }, [draftResult]);

  // A4 Tiling Layout for overlay preview
  const a4Tiling = useMemo(
    () => calculateA4Tiling(effectiveBB.width, effectiveBB.height),
    [effectiveBB.width, effectiveBB.height]
  );

  // Center-anchored SVG viewBox calculations
  const padX = 75;
  const padY = 80;
  const fullW = effectiveBB.width + padX * 2;
  const fullH = effectiveBB.height + padY * 2;
  const centerX = effectiveBB.minX + effectiveBB.width / 2;
  const centerY = effectiveBB.minY + effectiveBB.height / 2;
  const vbW = fullW / zoom;
  const vbH = fullH / zoom;
  const vbX = centerX - vbW / 2 - pan.x;
  const vbY = centerY - vbH / 2 - pan.y;

  // Dynamic inverse-zoom typography & stroke scale (readable at every block size and zoom level)
  const baseMmPerPx = Math.max(
    fullW / Math.max(320, containerSize.width),
    fullH / Math.max(320, containerSize.height)
  );
  const invZoomMultiplier = Math.max(0.35, Math.min(1.6, 1 / Math.sqrt(zoom)));
  const uiScale = baseMmPerPx * invZoomMultiplier;
  const strokeUnit = Math.max(0.55, Math.min(2.4, uiScale));
  const labelFontSize = Math.max(2.6, Math.min(24, 10.5 * uiScale));

  // Convert screen client coordinates into SVG pattern space (mm)
  const clientToSvgMm = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0, scale: 1 };
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width / vbW, rect.height / vbH);
      const ox = (rect.width - vbW * scale) / 2;
      const oy = (rect.height - vbH * scale) / 2;
      return {
        x: vbX + (clientX - rect.left - ox) / Math.max(0.01, scale),
        y: vbY + (clientY - rect.top - oy) / Math.max(0.01, scale),
        scale,
      };
    },
    [vbX, vbY, vbW, vbH]
  );

  // Collect snap candidate vertices from points + contour endpoints
  const snapVertices = useMemo(() => {
    const verts: Array<{ x: number; y: number }> = [];
    for (const pt of Object.values(points)) {
      if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        verts.push({ x: pt.x, y: pt.y });
      }
    }
    if (Array.isArray(draftResult?.contours)) {
      for (const c of draftResult.contours) {
        const sampled = sampleSvgPath(c, 4).points;
        for (const p of sampled) verts.push(p);
      }
    }
    return verts;
  }, [points, draftResult?.contours]);

  const snapPointToVertex = useCallback(
    (x: number, y: number, scale: number) => {
      const tolMm = 16 / Math.max(0.05, scale);
      let best: { x: number; y: number } | null = null;
      let bestDist = tolMm;
      for (const v of snapVertices) {
        const d = Math.hypot(v.x - x, v.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = v;
        }
      }
      if (best) return { x: best.x, y: best.y, snapped: true };
      return { x, y, snapped: false };
    },
    [snapVertices]
  );

  const hasPieceOffsets = Object.keys(pieceOffsets).length > 0;

  // Pointer/Touch friendly pan + measure + piece-move handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;

    if (canvasTool === 'DRAW_LINE') {
      const raw = clientToSvgMm(e.clientX, e.clientY);
      const snapped = snapPointToVertex(raw.x, raw.y, raw.scale);
      if (!drawStart) {
        setDrawStart({ x: snapped.x, y: snapped.y });
        setDrawCursor({ x: snapped.x, y: snapped.y });
      } else {
        const len = Math.hypot(snapped.x - drawStart.x, snapped.y - drawStart.y);
        if (len >= 5 && onAddCustomLine) {
          onAddCustomLine({
            id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            x1: Number(drawStart.x.toFixed(1)),
            y1: Number(drawStart.y.toFixed(1)),
            x2: Number(snapped.x.toFixed(1)),
            y2: Number(snapped.y.toFixed(1)),
            kind: drawLineKind,
            label:
              drawLineKind === 'CUT'
                ? 'خط برش / چاک'
                : drawLineKind === 'FOLD'
                ? 'خط تا / پیلی'
                : 'خط طراحی داخلی',
          });
        }
        setDrawStart(null);
        setDrawCursor(null);
      }
      return;
    }

    if (canvasTool === 'MEASURE') {
      const raw = clientToSvgMm(e.clientX, e.clientY);
      const snapped = snapPointToVertex(raw.x, raw.y, raw.scale);
      if (!measureA || measurePinned) {
        setMeasureA(snapped);
        setMeasureB(snapped);
        setMeasurePinned(false);
      } else {
        setMeasureB(snapped);
        setMeasurePinned(true);
      }
      return;
    }

    if (canvasTool === 'MOVE_PIECE') {
      // Piece drags start on individual polygon `<g>`; falling through to empty canvas pans
    }

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      moved: false,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic event
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (nodeDragRef.current && onUpdateContour) {
      const nd = nodeDragRef.current;
      const dStr = draftResult?.contours?.[nd.contourIdx];
      if (dStr) {
        const raw = clientToSvgMm(e.clientX, e.clientY);
        const updated =
          nd.kind === 'ANCHOR'
            ? moveContourAnchor(dStr, nd.segIdx, raw.x, raw.y)
            : moveContourHandle(dStr, nd.segIdx, nd.handleKey || 'c1', raw.x, raw.y);
        onUpdateContour(nd.contourIdx, updated);
      }
      return;
    }

    if (pieceDragRef.current) {
      const pd = pieceDragRef.current;
      const dxMm = (e.clientX - pd.startClientX) * pd.mmPerPx;
      const dyMm = (e.clientY - pd.startClientY) * pd.mmPerPx;
      setPieceOffsets((prev) => ({
        ...prev,
        [pd.idx]: { dx: pd.startDx + dxMm, dy: pd.startDy + dyMm },
      }));
      return;
    }

    if (canvasTool === 'DRAW_LINE') {
      const raw = clientToSvgMm(e.clientX, e.clientY);
      const snapped = snapPointToVertex(raw.x, raw.y, raw.scale);
      setSnapPreview(snapped.snapped ? { x: snapped.x, y: snapped.y } : null);
      if (drawStart) {
        setDrawCursor({ x: snapped.x, y: snapped.y });
      }
      return;
    }

    if (canvasTool === 'MEASURE') {
      const raw = clientToSvgMm(e.clientX, e.clientY);
      const snapped = snapPointToVertex(raw.x, raw.y, raw.scale);
      setSnapPreview(snapped.snapped ? { x: snapped.x, y: snapped.y } : null);
      if (measureA && !measurePinned) {
        setMeasureB(snapped);
      }
      return;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;
    if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) {
      drag.moved = true;
    }
    const svgFitScale = Math.min(containerSize.width / vbW, containerSize.height / vbH);
    const dxMm = dxPx / Math.max(0.1, svgFitScale);
    const dyMm = dyPx / Math.max(0.1, svgFitScale);
    setPan({
      x: drag.startPanX + dxMm,
      y: drag.startPanY + dyMm,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (nodeDragRef.current) {
      nodeDragRef.current = null;
      return;
    }
    if (pieceDragRef.current) {
      pieceDragRef.current = null;
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const targetEl = e.target as Element | null;
    if (!drag.moved && !(targetEl && targetEl.closest('.cursor-pointer'))) {
      setPinnedItem(null);
    }
    dragRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  // Progressive Step Element Calculation (Educational Mode)
  const { visibleElementSet, currentStepElementSet, pointStepMap, isStepActive, isFinalStep } =
    useMemo(() => {
      const pStepMap = new Map<string, (typeof steps)[number]>();
      steps.forEach((s) => {
        s?.elements?.forEach((el) => {
          if (!pStepMap.has(el)) pStepMap.set(el, s);
        });
      });

      if (showAll || !steps.length || isCutReady) {
        return {
          visibleElementSet: new Set<string>(),
          currentStepElementSet: new Set<string>(),
          pointStepMap: pStepMap,
          isStepActive: false,
          isFinalStep: true,
        };
      }

      const vis = new Set<string>();
      const cur = new Set<string>();

      for (let i = 0; i <= currentStepIndex && i < steps.length; i++) {
        const s = steps[i];
        if (s?.elements) {
          s.elements.forEach((el) => {
            vis.add(el);
            if (i === currentStepIndex) {
              cur.add(el);
            }
          });
        }
      }

      activeElements.forEach((el) => cur.add(el));

      return {
        visibleElementSet: vis,
        currentStepElementSet: cur,
        pointStepMap: pStepMap,
        isStepActive: true,
        isFinalStep: currentStepIndex >= steps.length - 1,
      };
    }, [steps, currentStepIndex, showAll, activeElements, isCutReady]);

  // CB / CF guide geometry (Educational Mode only)
  const cbCfInfo = useMemo(() => {
    const isCbCfApplicable = detectedBlockType === 'BODICE' || detectedBlockType === 'SKIRT';
    const cbLine = constructionLines.find(
      (l) => l.label && (l.label.includes('CB') || l.label.includes('مرکزی پشت') || l.label.includes('وسط پشت'))
    );
    const cfLine = constructionLines.find(
      (l) => l.label && (l.label.includes('CF') || l.label.includes('مرکزی جلو') || l.label.includes('وسط جلو'))
    );

    const cbX = cbLine ? cbLine.from.x : points.cbWaist?.x ?? points.cbHip?.x ?? points.nape?.x ?? effectiveBB.minX;
    const cbYTop = cbLine
      ? Math.min(cbLine.from.y, cbLine.to.y)
      : points.nape?.y ?? points.cbWaist?.y ?? effectiveBB.minY;
    const cbYBottom = cbLine
      ? Math.max(cbLine.from.y, cbLine.to.y)
      : points.cbHem?.y ?? points.cbHip?.y ?? effectiveBB.maxY;

    const cfX = cfLine
      ? cfLine.from.x
      : points.cfWaist?.x ?? points.cfHip?.x ?? points.frontNeckPit?.x ?? effectiveBB.maxX;
    const cfYTop = cfLine
      ? Math.min(cfLine.from.y, cfLine.to.y)
      : points.frontNeckPit?.y ?? points.cfWaist?.y ?? effectiveBB.minY;
    const cfYBottom = cfLine
      ? Math.max(cfLine.from.y, cfLine.to.y)
      : points.cfHem?.y ?? points.cfHip?.y ?? effectiveBB.maxY;

    return {
      active: isCbCfApplicable,
      cb: { x: cbX, yTop: cbYTop, yBottom: cbYBottom },
      cf: { x: cfX, yTop: cfYTop, yBottom: cfYBottom },
    };
  }, [detectedBlockType, constructionLines, points, effectiveBB]);

  // Horizontal Reference Levels (Educational Mode only)
  const horizontalLevels = useMemo(() => {
    const levels: Array<{ id: string; y: number; label: string; color: string; bgColor: string }> = [];

    if (detectedBlockType === 'BODICE') {
      const armholeLine = constructionLines.find(
        (l) => l.label && (l.label.includes('کف حلقه') || l.label.includes('حلقه آستین'))
      );
      const armholeY = armholeLine
        ? (armholeLine.from.y + armholeLine.to.y) / 2
        : points.sideSeamUnderarm?.y ?? (draftResult.Da ? Number(draftResult.Da) * 10 : null);
      if (armholeY !== null) {
        levels.push({
          id: 'level-armhole',
          y: armholeY,
          label: 'کف حلقه',
          color: '#4F46E5',
          bgColor: 'rgba(238, 242, 255, 0.96)',
        });
      }
    }

    if (detectedBlockType === 'BODICE' || detectedBlockType === 'SKIRT') {
      const waistLine = constructionLines.find((l) => l.label && l.label.includes('خط کمر'));
      const waistY = waistLine
        ? (waistLine.from.y + waistLine.to.y) / 2
        : points.cbWaist?.y ?? points.cfWaist?.y ?? (detectedBlockType === 'SKIRT' ? 0 : null);
      if (waistY !== null) {
        levels.push({
          id: 'level-waist',
          y: waistY,
          label: 'خط کمر',
          color: '#0284C7',
          bgColor: 'rgba(240, 249, 255, 0.96)',
        });
      }
    }

    if (detectedBlockType === 'BODICE' || detectedBlockType === 'SKIRT' || detectedBlockType === 'TROUSER') {
      const hipLine = constructionLines.find((l) => l.label && l.label.includes('خط باسن'));
      const hipY = hipLine
        ? (hipLine.from.y + hipLine.to.y) / 2
        : points.sideHip?.y ?? points.cbHip?.y ?? points.cfHip?.y ?? null;
      if (hipY !== null) {
        levels.push({
          id: 'level-hip',
          y: hipY,
          label: 'خط باسن',
          color: '#D97706',
          bgColor: 'rgba(255, 251, 235, 0.96)',
        });
      }
    }

    if (detectedBlockType === 'TROUSER') {
      const crotchLine = constructionLines.find((l) => l.label && l.label.includes('خط فاق'));
      if (crotchLine) {
        levels.push({
          id: 'level-crotch',
          y: (crotchLine.from.y + crotchLine.to.y) / 2,
          label: 'خط فاق',
          color: '#7C3AED',
          bgColor: 'rgba(245, 243, 255, 0.96)',
        });
      }
      const kneeLine = constructionLines.find((l) => l.label && l.label.includes('خط زانو'));
      if (kneeLine) {
        levels.push({
          id: 'level-knee',
          y: (kneeLine.from.y + kneeLine.to.y) / 2,
          label: 'خط زانو',
          color: '#475569',
          bgColor: 'rgba(248, 250, 252, 0.96)',
        });
      }
    }

    return levels;
  }, [constructionLines, points, detectedBlockType, draftResult.Da]);

  // Clean, accurately centered piece badges computed from contour geometry
  const panelBadges = useMemo(() => {
    const badges: Array<{
      id: string;
      x: number;
      y: number;
      title: string;
      subtitle: string;
      theme: 'indigo' | 'emerald' | 'purple';
    }> = [];

    const contours = draftResult?.contours || [];
    const getContourCenter = (idx: number, yRatio = 0.42) => {
      const d = contours[idx];
      if (!d) return null;
      const sampled = sampleSvgPath(d, 8).points;
      if (!sampled.length) return null;
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (const p of sampled) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      return {
        x: (minX + maxX) / 2,
        y: minY + (maxY - minY) * yRatio,
      };
    };

    if (Array.isArray(draftResult?.pieceLabels) && draftResult.pieceLabels.length === contours.length && contours.length >= 3) {
      const themes: Array<'indigo' | 'emerald' | 'purple'> = ['indigo', 'purple', 'emerald', 'indigo'];
      draftResult.pieceLabels.forEach((lbl: string, idx: number) => {
        const c = getContourCenter(idx, 0.44);
        badges.push({
          id: `custom-piece-${idx}`,
          x: c?.x ?? effectiveBB.minX + ((idx + 0.5) / contours.length) * effectiveBB.width,
          y: c?.y ?? effectiveBB.minY + effectiveBB.height * 0.42,
          title: lbl,
          subtitle: seamAllowanceCm > 0 ? `زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : 'برش پرنسسی',
          theme: themes[idx % themes.length],
        });
      });
    } else if (detectedBlockType === 'BODICE') {
      const c0 = getContourCenter(0, 0.44);
      const c1 = getContourCenter(1, 0.44);
      badges.push({
        id: 'bodice-back',
        x: c0?.x ?? effectiveBB.minX + effectiveBB.width * 0.25,
        y: c0?.y ?? effectiveBB.minY + effectiveBB.height * 0.42,
        title: 'بالاتنه پشت (CB)',
        subtitle: seamAllowanceCm > 0 ? `دولای بسته · زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : 'دولای بسته پشت',
        theme: 'indigo',
      });
      badges.push({
        id: 'bodice-front',
        x: c1?.x ?? effectiveBB.minX + effectiveBB.width * 0.75,
        y: c1?.y ?? effectiveBB.minY + effectiveBB.height * 0.42,
        title: 'بالاتنه پیش (CF)',
        subtitle: seamAllowanceCm > 0 ? `خط مرکزی پیش · زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : 'خط مرکزی پیش',
        theme: 'emerald',
      });
    } else if (detectedBlockType === 'SKIRT') {
      const c0 = getContourCenter(0, 0.42);
      const c1 = getContourCenter(1, 0.42);
      badges.push({
        id: 'skirt-back',
        x: c0?.x ?? effectiveBB.minX + effectiveBB.width * 0.25,
        y: c0?.y ?? effectiveBB.minY + effectiveBB.height * 0.4,
        title: 'پشت دامن (CB)',
        subtitle: seamAllowanceCm > 0 ? `زیپ / دولای بسته · زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : 'راستای وسط پشت',
        theme: 'indigo',
      });
      badges.push({
        id: 'skirt-front',
        x: c1?.x ?? effectiveBB.minX + effectiveBB.width * 0.75,
        y: c1?.y ?? effectiveBB.minY + effectiveBB.height * 0.4,
        title: 'پیش دامن (CF)',
        subtitle: seamAllowanceCm > 0 ? `دولای بسته · زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : 'راستای وسط جلو',
        theme: 'emerald',
      });
    } else if (detectedBlockType === 'TROUSER') {
      const c0 = getContourCenter(0, 0.34);
      const c1 = getContourCenter(1, 0.34);
      badges.push({
        id: 'trouser-front',
        x: c0?.x ?? effectiveBB.minX + effectiveBB.width * 0.28,
        y: c0?.y ?? effectiveBB.minY + effectiveBB.height * 0.32,
        title: 'پیش شلوار (CF)',
        subtitle: seamAllowanceCm > 0 ? `۲ عدد قرینه · زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : '۲ عدد قرینه',
        theme: 'emerald',
      });
      badges.push({
        id: 'trouser-back',
        x: c1?.x ?? effectiveBB.minX + effectiveBB.width * 0.72,
        y: c1?.y ?? effectiveBB.minY + effectiveBB.height * 0.32,
        title: 'پشت شلوار (CB)',
        subtitle: seamAllowanceCm > 0 ? `۲ عدد قرینه · زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : '۲ عدد قرینه',
        theme: 'indigo',
      });
    } else if (detectedBlockType === 'SLEEVE') {
      const c0 = getContourCenter(0, 0.42);
      badges.push({
        id: 'sleeve-body',
        x: c0?.x ?? effectiveBB.minX + effectiveBB.width / 2,
        y: c0?.y ?? effectiveBB.minY + effectiveBB.height * 0.42,
        title: 'آستین (راست: پیش | چپ: پشت)',
        subtitle: seamAllowanceCm > 0 ? `۲ عدد قرینه · زاپاس ${toPersianDigits(seamAllowanceCm)}cm` : '۲ عدد قرینه',
        theme: 'purple',
      });
    }

    return badges;
  }, [detectedBlockType, draftResult?.contours, draftResult?.pieceLabels, effectiveBB, seamAllowanceCm]);

  // Deduplicated, collision-filtered points for Educational Mode
  const renderedPoints = useMemo(() => {
    if (isCutReady || !showPointLabels) return [];

    // Group points by rounded coordinate so sleeve aliases (crownApex / point1 / pt1) don't stack
    const coordGroups = new Map<string, Array<{ id: string; pt: { x: number; y: number; label?: string } }>>();
    for (const [id, pt] of Object.entries(points)) {
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      if (isStepActive && !isFinalStep && visibleElementSet.size > 0 && !visibleElementSet.has(id)) {
        continue;
      }
      const key = `${Math.round(pt.x * 2)}:${Math.round(pt.y * 2)}`;
      const list = coordGroups.get(key) || [];
      list.push({ id, pt });
      coordGroups.set(key, list);
    }

    // Pick single best representative key per coordinate
    const deduped: Array<{
      id: string;
      pt: { x: number; y: number; label?: string };
      isCurrent: boolean;
      priority: number;
      label: string;
    }> = [];

    for (const group of coordGroups.values()) {
      group.sort((a, b) => {
        const aCur = currentStepElementSet.has(a.id) ? 1 : 0;
        const bCur = currentStepElementSet.has(b.id) ? 1 : 0;
        if (aCur !== bCur) return bCur - aCur;
        const aAlias = /^pt\d+$/i.test(a.id) ? 2 : /^point\d+$/i.test(a.id) ? 1 : 0;
        const bAlias = /^pt\d+$/i.test(b.id) ? 2 : /^point\d+$/i.test(b.id) ? 1 : 0;
        return aAlias - bAlias;
      });
      const chosen = group[0];
      const isCurrent = group.some((g) => currentStepElementSet.has(g.id));
      const isActive = group.some((g) => activeElements.includes(g.id));
      const isPinnedOrHovered =
        (pinnedItem?.kind === 'POINT' && group.some((g) => g.id === pinnedItem.id)) ||
        (hoveredItem?.kind === 'POINT' && group.some((g) => g.id === hoveredItem.id));

      const priority = isPinnedOrHovered ? 4 : isActive ? 3 : isCurrent ? 2 : 1;
      deduped.push({
        id: chosen.id,
        pt: chosen.pt,
        isCurrent,
        priority,
        label: resolvePointLabel(chosen.id, chosen.pt.label),
      });
    }

    // Sort highest priority first so collision check protects active/current/hovered labels
    deduped.sort((a, b) => b.priority - a.priority);

    const placedRects: LabelRect[] = [];
    const padOffset = 6 * uiScale;
    const badgeH = 16 * uiScale;

    return deduped.map((item) => {
      const charW = 5.4 * uiScale;
      const badgeW = Math.max(24 * uiScale, item.label.length * charW + 12 * uiScale);

      const candidates: Array<{ x: number; y: number }> = [
        { x: item.pt.x + padOffset, y: item.pt.y - badgeH / 2 },
        { x: item.pt.x - badgeW - padOffset, y: item.pt.y - badgeH / 2 },
        { x: item.pt.x - badgeW / 2, y: item.pt.y - badgeH - padOffset },
        { x: item.pt.x - badgeW / 2, y: item.pt.y + padOffset },
      ];

      let placedPos: { x: number; y: number } | null = null;
      for (const cand of candidates) {
        const rect: LabelRect = {
          x1: cand.x,
          y1: cand.y,
          x2: cand.x + badgeW,
          y2: cand.y + badgeH,
        };
        if (!placedRects.some((r) => rectsOverlap(r, rect, 3 * uiScale))) {
          placedRects.push(rect);
          placedPos = cand;
          break;
        }
      }

      // Always render text for active/hovered/current point even if crowded
      if (!placedPos && item.priority >= 3) {
        placedPos = candidates[0];
      }

      return {
        ...item,
        badgeW,
        badgeH,
        placedPos,
      };
    });
  }, [
    isCutReady,
    showPointLabels,
    points,
    isStepActive,
    isFinalStep,
    visibleElementSet,
    currentStepElementSet,
    activeElements,
    pinnedItem,
    hoveredItem,
    uiScale,
  ]);

  const stopBtnPointer = (e: React.PointerEvent) => {
    e.stopPropagation();
  };

  const nodeOverlays = useMemo(() => {
    if (canvasTool !== 'EDIT_NODES' || !Array.isArray(draftResult?.contours)) return [];
    return draftResult.contours.map((d, idx) => extractContourNodeOverlay(d, idx));
  }, [canvasTool, draftResult?.contours]);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full bg-slate-50 dark:bg-slate-950 overflow-hidden select-none touch-none ${
        isFullscreen
          ? 'h-full rounded-none border-0 shadow-none'
          : 'h-[520px] sm:h-[620px] rounded-2xl border shadow-inner'
      } ${
        canvasTool === 'MEASURE' || canvasTool === 'DRAW_LINE'
          ? 'cursor-crosshair'
          : isDragging
          ? 'cursor-grabbing'
          : 'cursor-grab'
      }`}
    >
      {/* Floating Canvas Controls Toolbar */}
      <div
        onPointerDown={stopBtnPointer}
        className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
      >
        <div className="flex flex-wrap items-center gap-1 bg-background/92 backdrop-blur border rounded-xl p-1.5 shadow-md pointer-events-auto">
          {/* CAD Tool Mode Selector (Pan / Edit Nodes / Draw Line / Tape Measure / Move Piece) */}
          <div className="inline-flex items-center rounded-lg bg-muted/70 p-0.5 ml-1">
            <button
              type="button"
              onClick={() => setCanvasTool('PAN')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                canvasTool === 'PAN'
                  ? 'bg-background text-primary shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="حرکت و مشاهده صفحه"
            >
              <Hand className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">نمایش</span>
            </button>
            {onUpdateContour && (
              <button
                type="button"
                onClick={() => setCanvasTool('EDIT_NODES')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  canvasTool === 'EDIT_NODES'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="ویرایش مستقیم گره‌ها و دستگیره منحنی Bézier (دبل‌کلیک روی خط صاف = منحنی)"
              >
                <Spline className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">گره</span>
              </button>
            )}
            {onAddCustomLine && (
              <button
                type="button"
                onClick={() => {
                  setCanvasTool('DRAW_LINE');
                  setDrawStart(null);
                  setDrawCursor(null);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  canvasTool === 'DRAW_LINE'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="رسم خط جدید (طراحی داخلی / برش و چاک / خط تا)"
              >
                <PenTool className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">خط</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCanvasTool('MEASURE');
                setMeasureA(null);
                setMeasureB(null);
                setMeasurePinned(false);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                canvasTool === 'MEASURE'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="خط‌کش / متر دیجیتال با چسبیدن به گره‌ها"
            >
              <Ruler className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">متر</span>
            </button>
            <button
              type="button"
              onClick={() => setCanvasTool('MOVE_PIECE')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                canvasTool === 'MOVE_PIECE'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              title="جابه‌جایی آزاد هر قطعه روی بوم"
            >
              <Move className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">جابه‌جایی</span>
            </button>
          </div>

          {hasCustomContours && onResetCustomContours && (
            <button
              type="button"
              onClick={onResetCustomContours}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold"
              title="بازنشانی ویرایش دستی گره‌ها به حالت پارامتریک"
            >
              <RotateCcw className="h-3 w-3" />
              <span>بازنشانی گره</span>
            </button>
          )}

          {hasPieceOffsets && (
            <button
              type="button"
              onClick={() => setPieceOffsets({})}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-teal-300 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-[10px] font-bold"
              title="بازگرداندن قطعات به جای اولیه"
            >
              <RotateCcw className="h-3 w-3" />
              <span>تراز</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z + 0.25))}
            className="p-1.5 hover:bg-muted rounded-lg text-foreground transition-colors"
            title="بزرگ‌نمایی"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z - 0.25))}
            className="p-1.5 hover:bg-muted rounded-lg text-foreground transition-colors"
            title="کوچک‌نمایی"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="flex items-center gap-1 px-2 py-1 hover:bg-muted rounded-lg text-xs font-bold text-foreground transition-colors"
            title="جای‌گذاری کامل الگو در مرکز کادر"
          >
            <Maximize2 className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">جای‌گذاری کامل در کادر</span>
          </button>
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold transition-colors ${
                isFullscreen
                  ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900'
                  : 'hover:bg-muted text-foreground'
              }`}
              title={isFullscreen ? 'خروج از تمام‌صفحه (ESC)' : 'حالت تمام‌صفحه (مدل فیگما)'}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-teal-600" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? 'خروج' : 'تمام‌صفحه'}
              </span>
            </button>
          )}
          <span className="text-xs font-mono font-bold px-2 text-muted-foreground border-r">
            {toPersianDigits(Math.round(zoom * 100))}%
          </span>

          <div className="h-4 w-px bg-border mx-0.5" />

          {/* A4 Tiling Overlay Toggle */}
          <button
            type="button"
            onClick={onToggleA4Tiling}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
              showA4Tiling
                ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border border-sky-300 dark:border-sky-700 font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
            title="نمایش / مخفی‌سازی شبکه برش صفحات A4"
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span>خط‌کش صفحات A4</span>
            <span className="text-[10px] font-mono opacity-80">
              ({toPersianDigits(a4Tiling.totalPages)})
            </span>
          </button>

          {/* Panel Badges Toggle */}
          <button
            type="button"
            onClick={() => setShowPanelBadges((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
              showPanelBadges
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
            title="نمایش / مخفی‌سازی عنوان قطعات الگو"
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span className="hidden md:inline">قطعات</span>
          </button>

          {onToggleGradingNest && (
            <button
              type="button"
              onClick={onToggleGradingNest}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
                showGradingNest
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
              title="نمایش چندسایزی روی هم (۳۶ تا ۴۶ مثل Gemini CAD)"
            >
              <Layers className="h-3.5 w-3.5" />
              <span className="hidden md:inline">چندسایزی</span>
            </button>
          )}

          {/* Educational-only Controls */}
          {!isCutReady && (
            <>
              <button
                type="button"
                onClick={() => setShowInitialFrame((prev) => !prev)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                  showInitialFrame
                    ? 'bg-primary/10 text-primary border border-primary/30 font-bold'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                title="نمایش / مخفی‌سازی کادر اولیه"
              >
                <Square className="h-3.5 w-3.5" />
                <span className="hidden md:inline">کادر</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRefLines((prev) => !prev)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                  showRefLines
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-bold'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                title="نمایش / مخفی‌سازی خطوط مبنا (CB/CF، کمر، باسن)"
              >
                <Layers className="h-3.5 w-3.5" />
                <span className="hidden md:inline">خطوط مبنا</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPointLabels((prev) => !prev)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                  showPointLabels
                    ? 'bg-primary/10 text-primary border border-primary/30 font-bold'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                title="نمایش / مخفی‌سازی نقاط و برچسب‌ها"
              >
                <Tag className="h-3.5 w-3.5" />
                <span className="hidden md:inline">نقاط</span>
              </button>
            </>
          )}
        </div>
        {/* Floating Draw-Line Type Picker & Active Drawn Lines Manager */}
        {(canvasTool === 'DRAW_LINE' || customLines.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 bg-background/95 backdrop-blur border rounded-xl px-2.5 py-1.5 shadow-md pointer-events-auto text-[10px] font-bold">
            {canvasTool === 'DRAW_LINE' && (
              <>
                <span className="text-muted-foreground">نوع خط:</span>
                {(
                  [
                    { id: 'INTERNAL', label: 'طراحی داخلی' },
                    { id: 'CUT', label: 'برش / چاک' },
                    { id: 'FOLD', label: 'خط تا / پیلی' },
                  ] as Array<{ id: CustomLineKind; label: string }>
                ).map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setDrawLineKind(k.id)}
                    className={`px-2 py-0.5 rounded-md border ${
                      drawLineKind === k.id
                        ? k.id === 'CUT'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : k.id === 'FOLD'
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-muted text-foreground'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </>
            )}
            {customLines.length > 0 && (
              <div className="flex items-center gap-1 border-r pr-1.5 mr-0.5">
                <span className="text-muted-foreground">خطوط افزوده: {toPersianDigits(customLines.length)}</span>
                {onClearCustomLines && (
                  <button
                    type="button"
                    onClick={onClearCustomLines}
                    className="inline-flex items-center gap-0.5 text-rose-600 hover:underline px-1"
                    title="حذف همه خطوط افزوده"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>حذف</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sleek Corner Inspector Pill (Shows formula/details on hover or click) */}
      <div
        onPointerDown={stopBtnPointer}
        className="absolute bottom-3 right-3 z-20 max-w-xs sm:max-w-sm pointer-events-auto"
      >
        {activeInspected ? (
          <div className="bg-background/95 backdrop-blur border border-primary/30 rounded-xl px-3.5 py-2.5 shadow-lg space-y-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    activeInspected.kind === 'POINT'
                      ? 'bg-primary'
                      : activeInspected.kind === 'LINE'
                      ? 'bg-indigo-600'
                      : 'bg-rose-600'
                  }`}
                />
                <span className="text-xs font-black text-foreground">{activeInspected.label}</span>
              </div>
              {pinnedItem && (
                <button
                  type="button"
                  onClick={() => setPinnedItem(null)}
                  className="p-0.5 rounded hover:bg-muted text-muted-foreground"
                  title="بستن"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeInspected.kind === 'POINT' && (
              <div className="text-[11px] text-muted-foreground space-y-0.5">
                <div className="font-mono" dir="ltr">
                  X: {toPersianDigits((activeInspected.xMm / 10).toFixed(1))} cm · Y:{' '}
                  {toPersianDigits((activeInspected.yMm / 10).toFixed(1))} cm
                </div>
                {activeInspected.stepTitle && (
                  <p className="text-[10px] text-primary font-semibold">
                    مرحله: {activeInspected.stepTitle}
                  </p>
                )}
                {activeInspected.values && Object.keys(activeInspected.values).length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {Object.entries(activeInspected.values).map(([k, v]) => (
                      <span
                        key={k}
                        className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-medium text-foreground"
                      >
                        {k}: <strong className="font-mono text-primary">{toPersianDigits(String(v))}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeInspected.kind === 'LINE' && (
              <div className="text-[11px] text-muted-foreground space-y-0.5">
                <div>
                  طول خط:{' '}
                  <strong className="font-mono text-primary">
                    {toPersianDigits(activeInspected.lengthCm.toFixed(1))} cm
                  </strong>{' '}
                  · <span>{activeInspected.typeLabel}</span>
                </div>
                {activeInspected.stepTitle && (
                  <p className="text-[10px] text-primary font-semibold">
                    مرحله: {activeInspected.stepTitle}
                  </p>
                )}
              </div>
            )}

            {activeInspected.kind === 'NOTCH' && (
              <div className="text-[11px] text-muted-foreground font-mono" dir="ltr">
                چرت موازنه · X: {toPersianDigits((activeInspected.xMm / 10).toFixed(1))} cm · Y:{' '}
                {toPersianDigits((activeInspected.yMm / 10).toFixed(1))} cm
              </div>
            )}
          </div>
        ) : (
          <div className="bg-background/85 backdrop-blur border rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Info className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>
              {isCutReady
                ? 'روی چرت‌ها حرکت کنید تا موقعیت موازنه نمایش داده شود'
                : 'برای مشاهده اندازه و فرمول، روی هر نقطه یا خط کلیک یا هاور کنید'}
            </span>
          </div>
        )}
      </div>

      {/* Grading Nest Legend + Rules Table Controls */}
      {showGradingNest && gradingLayers.length > 0 && (
        <div
          onPointerDown={stopBtnPointer}
          className="absolute bottom-3 left-3 z-20 space-y-2 pointer-events-auto max-w-[92vw]"
        >
          {showGradingTable && (
            <div className="rounded-xl border bg-background/95 backdrop-blur p-3 shadow-xl w-64 space-y-2 text-[10px]">
              <div className="flex items-center justify-between border-b pb-1.5">
                <span className="font-black text-foreground">جدول قوانین رشد سایز</span>
                <button
                  type="button"
                  onClick={() => setShowGradingTable(false)}
                  className="p-0.5 hover:bg-muted rounded"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              {onChangeGradingGirthStep && (
                <div className="flex items-center justify-between gap-1">
                  <span className="text-muted-foreground font-bold">گام دورها:</span>
                  <div className="flex gap-1">
                    {[4, 5, 6].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onChangeGradingGirthStep(st)}
                        className={`px-2 py-0.5 rounded-md border font-bold ${
                          gradingGirthStepCm === st
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-muted text-foreground'
                        }`}
                      >
                        +{toPersianDigits(st)}cm
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="divide-y">
                {getGradingRulesTable(gradingGirthStepCm).map((row) => (
                  <div key={row.key} className="flex items-center justify-between py-1">
                    <span className="text-foreground font-medium">{row.labelFa}</span>
                    <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300" dir="ltr">
                      +{row.deltaCmPerStep.toFixed(1)} cm
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 bg-background/95 backdrop-blur border border-indigo-200 dark:border-indigo-800 rounded-xl px-3 py-1.5 shadow-sm text-[10px] font-bold text-foreground">
            <span className="text-indigo-700 dark:text-indigo-300">سایزبندی روی هم:</span>
            {gradingLayers.map((layer) => (
              <span key={layer.size} className="inline-flex items-center gap-1">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: layer.color }}
                />
                <span>{toPersianDigits(layer.size)}</span>
              </span>
            ))}
            <button
              type="button"
              onClick={() => setShowGradingTable((v) => !v)}
              className="mr-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100"
            >
              {showGradingTable ? 'بستن جدول' : 'جدول رشد'}
            </button>
          </div>
        </div>
      )}
      {!showGradingNest && isCutReady && (
        <div
          onPointerDown={stopBtnPointer}
          className="hidden sm:flex absolute bottom-3 left-3 z-20 items-center gap-3 bg-background/90 backdrop-blur border rounded-xl px-3 py-1.5 shadow-sm text-[10px] font-bold text-foreground pointer-events-auto"
        >
          <span className="flex items-center gap-1">
            <span className="inline-block w-3.5 h-0.5 bg-slate-900 dark:bg-slate-100" />
            خط دوخت
          </span>
          {seamAllowanceCm > 0 && (
            <span className="flex items-center gap-1 text-rose-600">
              <span className="inline-block w-3.5 border-t-2 border-dashed border-rose-600" />
              زاپاس برش ({toPersianDigits(seamAllowanceCm)}cm)
            </span>
          )}
          <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
            <span className="inline-block w-3 h-0.5 bg-emerald-600" />
            راستای پارچه
          </span>
          <span className="flex items-center gap-1 text-rose-600">
            <span className="inline-block h-2 w-2 bg-rose-600 rotate-45" />
            چرت موازنه
          </span>
        </div>
      )}

      {/* SVG Canvas Viewport */}
      <svg
        ref={svgRef}
        className="w-full h-full"
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <marker
            id="grainline-arrow"
            viewBox="0 0 10 10"
            refX="5"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#059669" />
          </marker>
          <pattern id="grid-pattern" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
          </pattern>
        </defs>

        {/* 10cm CAD Grid Background */}
        <rect
          x={effectiveBB.minX - 800}
          y={effectiveBB.minY - 800}
          width={effectiveBB.width + 1600}
          height={effectiveBB.height + 1600}
          fill="url(#grid-pattern)"
          opacity="0.55"
        />

        {/* A4 Tiling Grid Overlay (Preview of 190mm x 277mm printable tiles) */}
        {showA4Tiling && (
          <g id="layer-a4-tiling-overlay" className="pointer-events-none select-none">
            {a4Tiling.pages.map((page) => {
              const tileX = effectiveBB.minX + page.xOffsetMm;
              const tileY = effectiveBB.minY + page.yOffsetMm;
              const badgeW = 28 * uiScale;
              const badgeH = 16 * uiScale;
              return (
                <g key={page.indexLabel}>
                  <rect
                    x={tileX}
                    y={tileY}
                    width={a4Tiling.effWidthMm}
                    height={a4Tiling.effHeightMm}
                    fill="rgba(14, 165, 233, 0.035)"
                    stroke="#0284C7"
                    strokeWidth={1.1 * strokeUnit}
                    strokeDasharray={`${5 * strokeUnit},${4 * strokeUnit}`}
                  />
                  <rect
                    x={tileX + 4 * uiScale}
                    y={tileY + 4 * uiScale}
                    width={badgeW}
                    height={badgeH}
                    rx={3 * uiScale}
                    fill="rgba(2, 132, 199, 0.9)"
                  />
                  <text
                    x={tileX + 4 * uiScale + badgeW / 2}
                    y={tileY + 4 * uiScale + badgeH / 2}
                    fill="#FFFFFF"
                    fontFamily="Vazirmatn, sans-serif"
                    fontSize={9.5 * uiScale}
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {page.indexLabel}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* 5cm x 5cm Calibration Square (neatly positioned above top-left edge outside contours) */}
        <g
          id="calibration-square"
          transform={`translate(${effectiveBB.minX}, ${effectiveBB.minY - 58})`}
          className="pointer-events-none select-none"
        >
          <rect
            width="50"
            height="50"
            fill="rgba(37, 99, 235, 0.04)"
            stroke="#2563EB"
            strokeWidth={0.9 * strokeUnit}
            strokeDasharray="3,2"
          />
          <text
            x="56"
            y="25"
            fontFamily="Vazirmatn"
            fontSize={8.5 * uiScale}
            fontWeight="bold"
            dominantBaseline="central"
            fill="#1D4ED8"
          >
            مربع کالیبراسیون ۵×۵ cm
          </text>
        </g>

        {/* EDUCATIONAL MODE LAYERS ONLY */}
        {!isCutReady && (
          <>
            {/* Fallback Initial Drafting Frame */}
            {showInitialFrame && !hasFrameLinesInResult && (
              <g id="layer-initial-drafting-frame" className="pointer-events-none select-none">
                <rect
                  x={effectiveBB.minX}
                  y={effectiveBB.minY}
                  width={effectiveBB.width}
                  height={effectiveBB.height}
                  fill="none"
                  stroke={isStepActive && currentStepIndex === 0 ? '#7C3AED' : '#94A3B8'}
                  strokeWidth={(isStepActive && currentStepIndex === 0 ? 1.4 : 0.9) * strokeUnit}
                  strokeDasharray="5,4"
                />
              </g>
            )}

            {/* Layer 1: Progressive Construction Lines (interactive, clean, zero label clutter) */}
            <g id="layer-construction-lines">
              {constructionLines.map((line, idx) => {
                const isFrame = line.type === 'frame';
                if (isFrame && !showInitialFrame) return null;

                // Progressive step visibility: line.stepIndex <= currentStepIndex
                if (isStepActive && line.stepIndex !== undefined && line.stepIndex > currentStepIndex) {
                  return null;
                }

                const isCurrentStepLine =
                  isStepActive &&
                  (line.stepIndex === currentStepIndex ||
                    (line.label && currentStepElementSet.has(line.label)) ||
                    (isFrame && currentStepIndex === 0));

                const isInspectedLine =
                  activeInspected?.kind === 'LINE' && activeInspected.idx === idx;

                let stroke = isFrame ? '#94A3B8' : line.type === 'axis' ? '#64748B' : '#CBD5E1';
                let strokeWidth = (isFrame ? 1.0 : line.type === 'axis' ? 0.9 : 0.75) * strokeUnit;
                let strokeDasharray = isFrame ? '5,4' : line.type === 'axis' ? '7,3' : '3,3';

                if (isCurrentStepLine) {
                  stroke = '#7C3AED';
                  strokeWidth = 1.6 * strokeUnit;
                  strokeDasharray = isFrame ? '5,4' : 'none';
                }
                if (isInspectedLine) {
                  stroke = '#D97706';
                  strokeWidth = 2.2 * strokeUnit;
                }

                const lengthCm = Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y) / 10;
                const typeLabel =
                  line.type === 'frame'
                    ? 'کادر اولیه'
                    : line.type === 'axis'
                    ? 'محور تعادل'
                    : 'خط راهنما';
                const stepTitle =
                  line.stepIndex !== undefined ? steps[line.stepIndex]?.titleFa : undefined;
                const linePayload: InspectedItem = {
                  kind: 'LINE',
                  idx,
                  label: line.label || 'خط ساختار الگو',
                  lengthCm,
                  typeLabel,
                  stepTitle,
                };

                return (
                  <g
                    key={`cline-${idx}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredItem(linePayload)}
                    onMouseLeave={() =>
                      setHoveredItem((cur) => (cur?.kind === 'LINE' && cur.idx === idx ? null : cur))
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      setPinnedItem(linePayload);
                    }}
                  >
                    <line
                      x1={line.from.x}
                      y1={line.from.y}
                      x2={line.to.x}
                      y2={line.to.y}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={strokeDasharray}
                    />
                    {/* Invisible wide hit target for easy hover/click */}
                    <line
                      x1={line.from.x}
                      y1={line.from.y}
                      x2={line.to.x}
                      y2={line.to.y}
                      stroke="transparent"
                      strokeWidth={10 * strokeUnit}
                    />
                  </g>
                );
              })}
            </g>

            {/* Layer 3: Horizontal Reference Levels (Clean margin tags only) */}
            {showRefLines && (
              <g id="layer-horizontal-reference-levels" className="pointer-events-none select-none">
                {horizontalLevels.map((lvl) => {
                  const badgeW = Math.max(38 * uiScale, lvl.label.length * 5.2 * uiScale + 12 * uiScale);
                  const badgeH = 15 * uiScale;
                  return (
                    <g key={lvl.id}>
                      <line
                        x1={effectiveBB.minX - 18}
                        y1={lvl.y}
                        x2={effectiveBB.maxX + 18}
                        y2={lvl.y}
                        stroke={lvl.color}
                        strokeWidth={0.85 * strokeUnit}
                        strokeDasharray="6,4"
                        opacity="0.7"
                      />
                      <g transform={`translate(${effectiveBB.minX - 20}, ${lvl.y})`}>
                        <rect
                          x={-badgeW}
                          y={-badgeH / 2}
                          width={badgeW}
                          height={badgeH}
                          rx={3.5 * uiScale}
                          fill={lvl.bgColor}
                          stroke={lvl.color}
                          strokeWidth={0.7 * strokeUnit}
                        />
                        <text
                          x={-badgeW / 2}
                          y={0}
                          fill={lvl.color}
                          fontSize={8.5 * uiScale}
                          fontWeight="bold"
                          fontFamily="Vazirmatn"
                          textAnchor="middle"
                          dominantBaseline="central"
                        >
                          {lvl.label}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Layer 4: Clean Top CB & CF Indicators (Educational Mode) */}
            {showRefLines && cbCfInfo.active && (
              <g id="layer-cb-cf-indicators" className="pointer-events-none select-none">
                <line
                  x1={cbCfInfo.cb.x}
                  y1={cbCfInfo.cb.yTop}
                  x2={cbCfInfo.cb.x}
                  y2={cbCfInfo.cb.yBottom}
                  stroke="#4F46E5"
                  strokeWidth={1.3 * strokeUnit}
                  strokeDasharray="6,3"
                  opacity="0.8"
                />
                <g transform={`translate(${cbCfInfo.cb.x}, ${cbCfInfo.cb.yTop - 14 * uiScale})`}>
                  <rect
                    x={-44 * uiScale}
                    y={-8 * uiScale}
                    width={88 * uiScale}
                    height={16 * uiScale}
                    rx={4 * uiScale}
                    fill="#312E81"
                  />
                  <text
                    x={0}
                    y={0}
                    fill="#FFFFFF"
                    fontSize={8.5 * uiScale}
                    fontWeight="bold"
                    fontFamily="Vazirmatn"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    وسط پشت (CB)
                  </text>
                </g>

                <line
                  x1={cbCfInfo.cf.x}
                  y1={cbCfInfo.cf.yTop}
                  x2={cbCfInfo.cf.x}
                  y2={cbCfInfo.cf.yBottom}
                  stroke="#059669"
                  strokeWidth={1.3 * strokeUnit}
                  strokeDasharray="6,3"
                  opacity="0.8"
                />
                <g transform={`translate(${cbCfInfo.cf.x}, ${cbCfInfo.cf.yTop - 14 * uiScale})`}>
                  <rect
                    x={-44 * uiScale}
                    y={-8 * uiScale}
                    width={88 * uiScale}
                    height={16 * uiScale}
                    rx={4 * uiScale}
                    fill="#065F46"
                  />
                  <text
                    x={0}
                    y={0}
                    fill="#FFFFFF"
                    fontSize={8.5 * uiScale}
                    fontWeight="bold"
                    fontFamily="Vazirmatn"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    وسط جلو (CF)
                  </text>
                </g>
              </g>
            )}
          </>
        )}

        {/* Seam Allowance Contours (Dashed crimson cut edge) */}
        {Array.isArray(draftResult.seamAllowanceContours) &&
          draftResult.seamAllowanceContours.length > 0 &&
          (isCutReady || showAll || isFinalStep) && (
            <g id="layer-seam-allowance">
              {draftResult.seamAllowanceContours.map((cmd, idx) => {
                const off = pieceOffsets[idx] || { dx: 0, dy: 0 };
                return (
                  <path
                    key={`sa-${idx}`}
                    d={cmd}
                    transform={off.dx || off.dy ? `translate(${off.dx}, ${off.dy})` : undefined}
                    stroke="#E11D48"
                    strokeWidth={(isCutReady ? 1.3 : 0.9) * strokeUnit}
                    strokeDasharray={`${5 * strokeUnit},${3.5 * strokeUnit}`}
                    fill="none"
                    opacity={isCutReady ? 0.95 : 0.65}
                  />
                );
              })}
            </g>
          )}

        {/* Layer 1.5: Multi-Size Grading Nest Overlay (Gemini CAD style) */}
        {showGradingNest && gradingLayers.length > 0 && (
          <g id="layer-grading-nest" className="pointer-events-none">
            {gradingLayers.map((layer) => (
              <g key={`grade-${layer.size}`} opacity={layer.isBase ? 0.95 : 0.72}>
                {layer.contours.map((d, ci) => (
                  <path
                    key={`g-${layer.size}-${ci}`}
                    d={d}
                    fill="none"
                    stroke={layer.color}
                    strokeWidth={(layer.isBase ? 1.5 : 0.95) * strokeUnit}
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            ))}
          </g>
        )}

        {/* Layer 2: Pattern Cut Contours (individually draggable in MOVE_PIECE mode) */}
        <g id="layer-pattern-cut-outline">
          {draftResult.contours?.map((cmd, i) => {
            const shouldRenderFull = isCutReady || showAll || isFinalStep;
            const off = pieceOffsets[i] || { dx: 0, dy: 0 };
            return (
              <path
                key={i}
                d={cmd}
                transform={off.dx || off.dy ? `translate(${off.dx}, ${off.dy})` : undefined}
                onPointerDown={
                  canvasTool === 'MOVE_PIECE'
                    ? (e) => {
                        e.stopPropagation();
                        const svg = svgRef.current;
                        const rect = svg?.getBoundingClientRect();
                        const scale = rect ? Math.min(rect.width / vbW, rect.height / vbH) : 1;
                        pieceDragRef.current = {
                          idx: i,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          startDx: off.dx,
                          startDy: off.dy,
                          mmPerPx: 1 / Math.max(0.01, scale),
                        };
                      }
                    : undefined
                }
                className={canvasTool === 'MOVE_PIECE' ? 'cursor-move' : undefined}
                stroke={canvasTool === 'MOVE_PIECE' ? '#0f766e' : '#0F172A'}
                strokeWidth={(shouldRenderFull ? 1.7 : 0.95) * strokeUnit}
                strokeDasharray={shouldRenderFull ? 'none' : '4,4'}
                fill={
                  canvasTool === 'MOVE_PIECE'
                    ? 'rgba(20, 184, 166, 0.08)'
                    : isCutReady
                    ? 'rgba(255, 255, 255, 0.72)'
                    : shouldRenderFull
                    ? 'rgba(248, 250, 252, 0.45)'
                    : 'none'
                }
                opacity={shouldRenderFull ? 1 : 0.28}
              />
            );
          })}
        </g>

        {/* Layer 6: Darts */}
        {(isCutReady || showAll || isFinalStep || currentStepIndex >= Math.max(0, steps.length - 1)) && (
          <g id="layer-darts" stroke="#2563EB" strokeWidth={1.0 * strokeUnit} fill="rgba(37, 99, 235, 0.06)">
            {draftResult.darts?.map((dartPts, idx) => (
              <polygon key={idx} points={dartPts.map((p) => `${p.x},${p.y}`).join(' ')} />
            ))}
          </g>
        )}

        {/* Layer 7: Grainlines with Double Arrows */}
        {(isCutReady || showAll || isFinalStep || !isStepActive) && (
          <g id="layer-grainlines" stroke="#059669" strokeWidth={1.1 * strokeUnit}>
            {(draftResult.grainlines && draftResult.grainlines.length > 0
              ? draftResult.grainlines
              : [
                  {
                    from: { x: effectiveBB.minX + effectiveBB.width / 2, y: effectiveBB.minY + 40 },
                    to: { x: effectiveBB.minX + effectiveBB.width / 2, y: effectiveBB.maxY - 40 },
                  },
                ]
            ).map((gl, idx) => {
              const mx = (gl.from.x + gl.to.x) / 2;
              const my = (gl.from.y + gl.to.y) / 2 + 24 * uiScale;
              return (
                <g key={`gl-${idx}`}>
                  <line
                    x1={gl.from.x}
                    y1={gl.from.y}
                    x2={gl.to.x}
                    y2={gl.to.y}
                    markerStart="url(#grainline-arrow)"
                    markerEnd="url(#grainline-arrow)"
                  />
                  {isCutReady && (
                    <text
                      x={mx + 8 * uiScale}
                      y={my}
                      fill="#047857"
                      stroke="none"
                      fontFamily="Vazirmatn"
                      fontSize={7.8 * uiScale}
                      fontWeight="bold"
                      className="pointer-events-none select-none"
                    >
                      راستای پارچه
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 8: Tailoring Notches (Crisp T-Ticks + Triangles) */}
        {(isCutReady || showAll || isFinalStep || !isStepActive) && (
          <g id="layer-notches">
            {draftResult.notches?.map((n, idx) => {
              const angleDeg = n.angle ?? 0;
              const notchPayload: InspectedItem = {
                kind: 'NOTCH',
                idx,
                label: n.label || 'چرت موازنه دوخت',
                xMm: n.x,
                yMm: n.y,
              };
              const isInspected = activeInspected?.kind === 'NOTCH' && activeInspected.idx === idx;
              const tickLen = 6.5 * strokeUnit;
              const triHalf = 2.6 * strokeUnit;

              return (
                <g
                  key={`notch-${idx}`}
                  transform={`translate(${n.x}, ${n.y}) rotate(${angleDeg})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredItem(notchPayload)}
                  onMouseLeave={() =>
                    setHoveredItem((cur) => (cur?.kind === 'NOTCH' && cur.idx === idx ? null : cur))
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    setPinnedItem(notchPayload);
                  }}
                >
                  {/* T-tick stem + cross cap */}
                  <line
                    x1={0}
                    y1={0}
                    x2={tickLen}
                    y2={0}
                    stroke={isInspected ? '#7C3AED' : '#DC2626'}
                    strokeWidth={1.3 * strokeUnit}
                  />
                  <line
                    x1={tickLen}
                    y1={-triHalf}
                    x2={tickLen}
                    y2={triHalf}
                    stroke={isInspected ? '#7C3AED' : '#DC2626'}
                    strokeWidth={1.2 * strokeUnit}
                  />
                  {/* Crisp seam triangle */}
                  <polygon
                    points={`0,${-triHalf * 0.75} ${tickLen * 0.6},0 0,${triHalf * 0.75}`}
                    fill={isInspected ? '#7C3AED' : '#DC2626'}
                    opacity="0.88"
                  />
                  <circle cx={0} cy={0} r={9 * uiScale} fill="transparent" />
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 5: Clean Piece Title Badges */}
        {showPanelBadges && (
          <g id="layer-panel-identification-badges" className="pointer-events-none select-none">
            {panelBadges.map((badge) => {
              const chipW = Math.max(84 * uiScale, badge.title.length * 5.6 * uiScale + 22 * uiScale);
              const chipH = (isCutReady ? 28 : 24) * uiScale;

              let themeBg = 'rgba(238, 242, 255, 0.94)';
              let themeBorder = '#6366F1';
              let themeText = '#312E81';
              let themeDot = '#4F46E5';

              if (badge.theme === 'emerald') {
                themeBg = 'rgba(236, 253, 245, 0.94)';
                themeBorder = '#10B981';
                themeText = '#064E3B';
                themeDot = '#059669';
              } else if (badge.theme === 'purple') {
                themeBg = 'rgba(245, 243, 255, 0.94)';
                themeBorder = '#8B5CF6';
                themeText = '#4C1D95';
                themeDot = '#7C3AED';
              }

              return (
                <g key={badge.id} transform={`translate(${badge.x}, ${badge.y})`}>
                  <rect
                    x={-chipW / 2}
                    y={-chipH / 2}
                    width={chipW}
                    height={chipH}
                    rx={6 * uiScale}
                    fill={themeBg}
                    stroke={themeBorder}
                    strokeWidth={0.9 * strokeUnit}
                  />
                  <circle
                    cx={-chipW / 2 + 10 * uiScale}
                    cy={-4.5 * uiScale}
                    r={2.5 * uiScale}
                    fill={themeDot}
                  />
                  <text
                    x={4 * uiScale}
                    y={-4.5 * uiScale}
                    fontSize={10 * uiScale}
                    fontWeight="bold"
                    fontFamily="Vazirmatn"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={themeText}
                  >
                    {badge.title}
                  </text>
                  <text
                    x={0}
                    y={6.5 * uiScale}
                    fontSize={7.8 * uiScale}
                    fontFamily="Vazirmatn"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#475569"
                  >
                    {badge.subtitle}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 9: Educational Points & Collision-Checked Dynamic Typography Labels */}
        {!isCutReady && showPointLabels && (
          <g id="layer-labels-persian" fontFamily="Vazirmatn">
            {renderedPoints.map((item) => {
              const stepMeta = pointStepMap.get(item.id);
              const pointPayload: InspectedItem = {
                kind: 'POINT',
                id: item.id,
                label: item.label,
                xMm: item.pt.x,
                yMm: item.pt.y,
                stepTitle: stepMeta?.titleFa,
                values: stepMeta?.calculatedValues,
              };
              const isInspected =
                activeInspected?.kind === 'POINT' && activeInspected.id === item.id;

              return (
                <g
                  key={item.id}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredItem(pointPayload)}
                  onMouseLeave={() =>
                    setHoveredItem((cur) =>
                      cur?.kind === 'POINT' && cur.id === item.id ? null : cur
                    )
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    setPinnedItem(pointPayload);
                  }}
                >
                  {/* Dot */}
                  <circle
                    cx={item.pt.x}
                    cy={item.pt.y}
                    r={(isInspected ? 4.2 : item.isCurrent ? 3.5 : 2.3) * uiScale}
                    fill={isInspected ? '#D97706' : item.isCurrent ? '#7C3AED' : '#475569'}
                    stroke="#FFFFFF"
                    strokeWidth={0.8 * strokeUnit}
                  />
                  {/* Generous invisible hit circle */}
                  <circle cx={item.pt.x} cy={item.pt.y} r={9 * uiScale} fill="transparent" />

                  {/* Collision-free Label Pill */}
                  {item.placedPos && (
                    <g className="pointer-events-none select-none">
                      <rect
                        x={item.placedPos.x}
                        y={item.placedPos.y}
                        width={item.badgeW}
                        height={item.badgeH}
                        rx={3.5 * uiScale}
                        fill={
                          isInspected
                            ? 'rgba(254, 243, 199, 0.96)'
                            : item.isCurrent
                            ? 'rgba(243, 232, 255, 0.96)'
                            : 'rgba(255, 255, 255, 0.92)'
                        }
                        stroke={
                          isInspected ? '#F59E0B' : item.isCurrent ? '#A855F7' : '#CBD5E1'
                        }
                        strokeWidth={0.7 * strokeUnit}
                      />
                      <text
                        x={item.placedPos.x + item.badgeW / 2}
                        y={item.placedPos.y + item.badgeH / 2}
                        fontSize={labelFontSize}
                        fontWeight={item.isCurrent || isInspected ? 'bold' : 'normal'}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={
                          isInspected ? '#92400E' : item.isCurrent ? '#6B21A8' : '#1E293B'
                        }
                      >
                        {item.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 10: Active Step Pulse Highlight (Educational Mode) */}
        {!isCutReady &&
          activeElements.map((elId) => {
            const pt = points[elId];
            if (!pt) return null;
            return (
              <g key={`pulse-${elId}`} className="animate-pulse pointer-events-none">
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={8.5 * uiScale}
                  fill="#8B5CF6"
                  fillOpacity="0.28"
                />
              </g>
            );
          })}

        {/* Layer 11: Interactive Two-Point CAD Tape Measure Overlay */}
        {(canvasTool === 'MEASURE' || canvasTool === 'DRAW_LINE') && snapPreview && (
          <circle
            cx={snapPreview.x}
            cy={snapPreview.y}
            r={6 * uiScale}
            fill="none"
            stroke="#10b981"
            strokeWidth={1.6 * strokeUnit}
            className="pointer-events-none"
          />
        )}

        {/* Layer 11.2: Rendered Custom Drawn Style/Cut/Fold Lines */}
        {customLines.length > 0 && (
          <g id="layer-custom-drawn-lines">
            {customLines.map((ln) => {
              const color =
                ln.kind === 'CUT'
                  ? '#be123c'
                  : ln.kind === 'FOLD'
                  ? '#0f766e'
                  : '#4f46e5';
              const dash = ln.kind === 'CUT' ? undefined : '7 4';
              return (
                <g key={ln.id}>
                  <line
                    x1={ln.x1}
                    y1={ln.y1}
                    x2={ln.x2}
                    y2={ln.y2}
                    stroke={color}
                    strokeWidth={(ln.kind === 'CUT' ? 2.1 : 1.5) * strokeUnit}
                    strokeDasharray={dash}
                  />
                  {onRemoveCustomLine && canvasTool === 'DRAW_LINE' && (
                    <circle
                      cx={(ln.x1 + ln.x2) / 2}
                      cy={(ln.y1 + ln.y2) / 2}
                      r={5.5 * uiScale}
                      fill="#ffffff"
                      stroke="#e11d48"
                      strokeWidth={1.2 * strokeUnit}
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onRemoveCustomLine(ln.id);
                      }}
                    >
                      <title>کلیک برای حذف این خط</title>
                    </circle>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 11.3: Live Draw-Line Preview */}
        {canvasTool === 'DRAW_LINE' && drawStart && drawCursor && (
          <line
            x1={drawStart.x}
            y1={drawStart.y}
            x2={drawCursor.x}
            y2={drawCursor.y}
            stroke={
              drawLineKind === 'CUT'
                ? '#be123c'
                : drawLineKind === 'FOLD'
                ? '#0f766e'
                : '#4f46e5'
            }
            strokeWidth={1.8 * strokeUnit}
            strokeDasharray="6 3"
            className="pointer-events-none"
          />
        )}

        {/* Layer 11.5: Direct Bézier Node & Control Handle Editor Overlay */}
        {canvasTool === 'EDIT_NODES' && onUpdateContour && (
          <g id="layer-node-editor">
            {nodeOverlays.map((ov) => (
              <g key={`ov-${ov.contourIdx}`}>
                {/* Double-click any straight segment to promote L -> C Bezier curve */}
                {ov.straightSegments.map((s) => (
                  <line
                    key={`st-${ov.contourIdx}-${s.segIdx}`}
                    x1={s.x1}
                    y1={s.y1}
                    x2={s.x2}
                    y2={s.y2}
                    stroke="transparent"
                    strokeWidth={12 * strokeUnit}
                    className="cursor-copy"
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      const dStr = draftResult?.contours?.[ov.contourIdx];
                      if (dStr) {
                        onUpdateContour(
                          ov.contourIdx,
                          promoteLineSegmentToCurve(dStr, s.segIdx)
                        );
                      }
                    }}
                  >
                    <title>دبل‌کلیک برای تبدیل خط صاف به منحنی Bézier</title>
                  </line>
                ))}

                {/* Tangent stem lines & draggable curve handles */}
                {ov.handles.map((h) => (
                  <g key={`hd-${ov.contourIdx}-${h.segIdx}-${h.handleKey}`}>
                    <line
                      x1={h.anchorX}
                      y1={h.anchorY}
                      x2={h.x}
                      y2={h.y}
                      stroke="#6366f1"
                      strokeWidth={0.85 * strokeUnit}
                      strokeDasharray="3 2"
                      pointerEvents="none"
                    />
                    <circle
                      cx={h.x}
                      cy={h.y}
                      r={4.2 * uiScale}
                      fill="#ffffff"
                      stroke="#4f46e5"
                      strokeWidth={1.3 * strokeUnit}
                      className="cursor-move"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        nodeDragRef.current = {
                          contourIdx: ov.contourIdx,
                          segIdx: h.segIdx,
                          kind: 'HANDLE',
                          handleKey: h.handleKey,
                        };
                      }}
                    >
                      <title>دستگیره منحنی Bézier — بکشید</title>
                    </circle>
                  </g>
                ))}

                {/* Draggable anchor vertices */}
                {ov.anchors.map((a) => (
                  <circle
                    key={`an-${ov.contourIdx}-${a.segIdx}`}
                    cx={a.x}
                    cy={a.y}
                    r={4.8 * uiScale}
                    fill="#0f766e"
                    stroke="#ffffff"
                    strokeWidth={1.2 * strokeUnit}
                    className="cursor-move"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      nodeDragRef.current = {
                        contourIdx: ov.contourIdx,
                        segIdx: a.segIdx,
                        kind: 'ANCHOR',
                      };
                    }}
                  >
                    <title>گره الگو — برای تغییر شکل بکشید</title>
                  </circle>
                ))}
              </g>
            ))}
          </g>
        )}

        {canvasTool === 'MEASURE' && measureA && measureB && (
          <g id="layer-tape-measure" className="pointer-events-none">
            <line
              x1={measureA.x}
              y1={measureA.y}
              x2={measureB.x}
              y2={measureB.y}
              stroke="#d97706"
              strokeWidth={1.8 * strokeUnit}
              strokeDasharray="6 3"
            />
            <circle cx={measureA.x} cy={measureA.y} r={3.5 * uiScale} fill="#d97706" />
            <circle cx={measureB.x} cy={measureB.y} r={3.5 * uiScale} fill="#d97706" />
            {(() => {
              const dx = measureB.x - measureA.x;
              const dy = measureB.y - measureA.y;
              const distCm = Math.hypot(dx, dy) / 10;
              const angle = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
              const mx = (measureA.x + measureB.x) / 2;
              const my = (measureA.y + measureB.y) / 2 - 14 * uiScale;
              return (
                <g transform={`translate(${mx}, ${my})`}>
                  <rect
                    x={-54 * uiScale}
                    y={-11 * uiScale}
                    width={108 * uiScale}
                    height={22 * uiScale}
                    rx={5 * uiScale}
                    fill="#1e293b"
                    stroke="#f59e0b"
                    strokeWidth={0.8 * strokeUnit}
                  />
                  <text
                    x={0}
                    y={0}
                    fill="#fbbf24"
                    fontSize={8.5 * uiScale}
                    fontWeight="800"
                    fontFamily="Vazirmatn, sans-serif"
                    textAnchor="middle"
                    dominantBaseline="central"
                    direction="ltr"
                  >
                    {distCm.toFixed(1)} cm · {angle.toFixed(0)}°
                  </text>
                </g>
              );
            })()}
          </g>
        )}
      </svg>
    </div>
  );
}
