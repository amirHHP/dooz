/**
 * Dooz Drafting Engine - 1:1 Scale SVG Generator
 */

import { computePatternBounds } from './geometry';

export function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

export function generatePatternSvg(draftResult: any): string {
  const bounds = computePatternBounds(draftResult);
  const padX = 25;
  const topPad = 85;
  const bottomPad = 25;

  const vbMinX = bounds.minX - padX;
  const vbMinY = bounds.minY - topPad;
  const widthMm = bounds.width + padX * 2;
  const heightMm = bounds.height + topPad + bottomPad;

  const blockType = String(draftResult?.blockType || 'PATTERN');
  const method = String(draftResult?.method || 'MULLER');
  const fitPreference = String(draftResult?.fitPreference || 'CLASSIC');
  const saCm = Number(draftResult?.seamAllowanceCm || 0);

  // 1. Construction lines
  const constructionLinesMarkup = Array.isArray(draftResult?.constructionLines)
    ? draftResult.constructionLines
        .map((line: any) => {
          if (!line?.from || !line?.to) return '';
          const isCustomCut = line.customKind === 'CUT';
          const isCustomFold = line.customKind === 'FOLD';
          const isCustomInternal = line.customKind === 'INTERNAL';
          const dash = isCustomCut
            ? 'none'
            : isCustomFold
            ? '6,3'
            : isCustomInternal
            ? '4,3'
            : line.type === 'frame'
            ? '4,4'
            : line.type === 'axis'
            ? '6,3'
            : '3,3';
          const stroke = isCustomCut
            ? '#BE123C'
            : isCustomFold
            ? '#0F766E'
            : isCustomInternal
            ? '#4F46E5'
            : line.type === 'frame'
            ? '#94A3B8'
            : line.type === 'axis'
            ? '#64748B'
            : '#CBD5E1';
          const width = isCustomCut
            ? '0.9'
            : isCustomFold || isCustomInternal
            ? '0.65'
            : line.type === 'frame'
            ? '0.45'
            : line.type === 'axis'
            ? '0.4'
            : '0.3';
          const mx = (line.from.x + line.to.x) / 2;
          const my = (line.from.y + line.to.y) / 2;
          const labelTag = line.label
            ? `<text x="${fmt(mx)}" y="${fmt(my - 1.5)}" font-family="Vazirmatn" font-size="2.8" fill="#64748B" text-anchor="middle" stroke="none">${escapeXml(line.label)}</text>`
            : '';
          return `<line x1="${fmt(line.from.x)}" y1="${fmt(line.from.y)}" x2="${fmt(line.to.x)}" y2="${fmt(line.to.y)}" stroke="${stroke}" stroke-dasharray="${dash}" stroke-width="${width}" />${labelTag}`;
        })
        .filter(Boolean)
        .join('\n    ')
    : '';

  // 2. Seam allowance contours (dashed)
  const seamAllowanceMarkup = Array.isArray(draftResult?.seamAllowanceContours)
    ? draftResult.seamAllowanceContours
        .map((d: string) => `<path d="${escapeXml(d)}" />`)
        .join('\n    ')
    : '';

  // 3. Cut outline contours
  const contoursMarkup = Array.isArray(draftResult?.contours)
    ? draftResult.contours
        .map((d: string) => `<path d="${escapeXml(d)}" />`)
        .join('\n    ')
    : '';

  // 4. Darts
  const dartsMarkup = Array.isArray(draftResult?.darts)
    ? draftResult.darts
        .map((dartPts: Array<{ x: number; y: number }>) => {
          if (!Array.isArray(dartPts) || dartPts.length < 2) return '';
          const ptsAttr = dartPts.map((p) => `${fmt(p.x)},${fmt(p.y)}`).join(' ');
          return `<polygon points="${ptsAttr}" />`;
        })
        .filter(Boolean)
        .join('\n    ')
    : '';

  // 5. Grainlines (with arrowheads)
  const grainlinesList: Array<{ from: { x: number; y: number }; to: { x: number; y: number } }> =
    Array.isArray(draftResult?.grainlines) && draftResult.grainlines.length > 0
      ? draftResult.grainlines
      : [
          {
            from: { x: bounds.minX + bounds.width / 2, y: bounds.minY + 30 },
            to: { x: bounds.minX + bounds.width / 2, y: bounds.maxY - 30 },
          },
        ];

  const grainlinesMarkup = grainlinesList
    .map((gl) => {
      if (!gl?.from || !gl?.to) return '';
      return `<line x1="${fmt(gl.from.x)}" y1="${fmt(gl.from.y)}" x2="${fmt(gl.to.x)}" y2="${fmt(gl.to.y)}" marker-start="url(#arrow)" marker-end="url(#arrow)" />`;
    })
    .filter(Boolean)
    .join('\n    ');

  // 6. Notches (5mm perpendicular tick marks + dot + optional label)
  const notchesMarkup = Array.isArray(draftResult?.notches)
    ? draftResult.notches
        .map((n: { x: number; y: number; label?: string; angle?: number }) => {
          if (!n || !Number.isFinite(n.x) || !Number.isFinite(n.y)) return '';
          const angleRad = (((n.angle ?? 0) as number) * Math.PI) / 180;
          const x2 = n.x + Math.cos(angleRad) * 5;
          const y2 = n.y + Math.sin(angleRad) * 5;
          return `<g><line x1="${fmt(n.x)}" y1="${fmt(n.y)}" x2="${fmt(x2)}" y2="${fmt(y2)}" /><circle cx="${fmt(n.x)}" cy="${fmt(n.y)}" r="0.9" fill="#DC2626" stroke="none" /></g>`;
        })
        .filter(Boolean)
        .join('\n    ')
    : '';

  // 7. Key points & Persian labels
  const pointsMarkup = draftResult?.points
    ? Object.entries(draftResult.points as Record<string, { x: number; y: number; label?: string }>)
        .map(([key, pt]) => {
          if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return '';
          const label = pt.label && pt.label.trim() ? pt.label : key;
          return `<g><circle cx="${fmt(pt.x)}" cy="${fmt(pt.y)}" r="1.2" fill="#475569" /><text x="${fmt(pt.x + 2.5)}" y="${fmt(pt.y - 1.5)}">${escapeXml(label)}</text></g>`;
        })
        .filter(Boolean)
        .join('\n    ')
    : '';

  const calX = vbMinX + 15;
  const calY = vbMinY + 15;
  const headerText = `${blockType} - ${method} | ${fitPreference}${saCm > 0 ? ` | SA ${saCm}cm` : ''}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(widthMm)}mm" height="${fmt(heightMm)}mm" viewBox="${fmt(vbMinX)} ${fmt(vbMinY)} ${fmt(widthMm)} ${fmt(heightMm)}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#059669" />
    </marker>
  </defs>
  <g id="calibration-square" transform="translate(${fmt(calX)}, ${fmt(calY)})">
    <rect width="50" height="50" fill="none" stroke="#2563EB" stroke-width="0.5" />
    <text x="25" y="25" font-family="Vazirmatn" font-size="3" text-anchor="middle" fill="#1E293B">${escapeXml('مربع کالیبراسیون ۵×۵ سانتی‌متر')}</text>
    <text x="60" y="18" font-family="Vazirmatn" font-size="4.5" font-weight="bold" fill="#0F172A">${escapeXml(`الگوی دوز - ${headerText}`)}</text>
    <text x="60" y="28" font-family="Vazirmatn" font-size="3.2" fill="#475569">${escapeXml(`مقیاس ۱:۱ میلی‌متر | ابعاد کادر: ${(bounds.width / 10).toFixed(1)} × ${(bounds.height / 10).toFixed(1)} cm`)}</text>
  </g>
  <g id="layer-construction-lines" stroke="#CBD5E1" stroke-dasharray="3,3" stroke-width="0.3">
    ${constructionLinesMarkup}
  </g>
  <g id="layer-seam-allowance" stroke="#DC2626" stroke-dasharray="4,3" stroke-width="0.5" fill="none">
    ${seamAllowanceMarkup}
  </g>
  <g id="layer-pattern-cut-outline" stroke="#0F172A" stroke-width="0.7" fill="none">
    ${contoursMarkup}
  </g>
  <g id="layer-darts" stroke="#2563EB" stroke-width="0.5" fill="none">
    ${dartsMarkup}
  </g>
  <g id="layer-grainlines" stroke="#059669" stroke-width="0.5" marker-start="url(#arrow)" marker-end="url(#arrow)">
    ${grainlinesMarkup}
  </g>
  <g id="layer-notches" stroke="#DC2626" stroke-width="0.7">
    ${notchesMarkup}
  </g>
  <g id="layer-labels-persian" font-family="Vazirmatn" font-size="3.5" fill="#1E293B">
    ${pointsMarkup}
  </g>
</svg>`;
}
