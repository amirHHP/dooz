/**
 * Dooz Drafting Engine - 1:1 Scale PDF Export (A4 Tiled & A0 Plotter)
 * Pure TypeScript deterministic PDF 1.4 binary compiler.
 */

import { A4PageTile, A4TilingLayout, CalibrationSquareData } from '@/types/drafting';
import { ComputedBounds, computePatternBounds, parseSvgPath } from './geometry';

export const PT_PER_MM = 2.834645669;

function escapePdfText(text: string): string {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function pdfNum(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

export function calculateA4Tiling(patternWidthMm: number, patternHeightMm: number): A4TilingLayout {
  const paperWidthMm = 210.0;
  const paperHeightMm = 297.0;
  const marginMm = 10.0;

  const effWidthMm = paperWidthMm - 2 * marginMm; // 190mm
  const effHeightMm = paperHeightMm - 2 * marginMm; // 277mm

  const cols = Math.max(1, Math.ceil(patternWidthMm / effWidthMm));
  const rows = Math.max(1, Math.ceil(patternHeightMm / effHeightMm));
  const totalPages = cols * rows;

  const pages: A4PageTile[] = [];
  const rowLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const getRowLabel = (r: number): string => {
    if (r < rowLetters.length) return rowLetters[r];
    return `${rowLetters[Math.floor(r / 26) - 1]}${rowLetters[r % 26]}`;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pageIndex = `${getRowLabel(r)}${c + 1}`;
      pages.push({
        row: r,
        col: c,
        indexLabel: pageIndex,
        xOffsetMm: c * effWidthMm,
        yOffsetMm: r * effHeightMm,
        hasTopNeighbor: r > 0,
        hasBottomNeighbor: r < rows - 1,
        hasLeftNeighbor: c > 0,
        hasRightNeighbor: c < cols - 1,
      });
    }
  }

  // 5cm x 5cm calibration square specifications
  const calibrationSquare: CalibrationSquareData = {
    widthMm: 50.0,
    heightMm: 50.0,
    widthPt: 50.0 * PT_PER_MM,
    heightPt: 50.0 * PT_PER_MM,
    diagonalMm: Math.sqrt(50 * 50 + 50 * 50),
    labelFa: 'مربع کالیبراسیون مقیاس ۵ × ۵ سانتی‌متر',
  };

  return {
    paperWidthMm,
    paperHeightMm,
    effWidthMm,
    effHeightMm,
    cols,
    rows,
    totalPages,
    pages,
    calibrationSquare,
  };
}

/**
 * Pure TypeScript PDF 1.4 Binary Generator
 */
export class SimplePdfDocument {
  private objects: string[] = [];
  private pageObjectIds: number[] = [];

  constructor() {}

  private addObject(content: string): number {
    this.objects.push(content);
    return this.objects.length + 1; // Object 1 is Pages root, so IDs start at 2
  }

  addPage(widthPt: number, heightPt: number, streamContent: string): void {
    const streamLen = Buffer.byteLength(streamContent, 'utf-8');
    const contentObjId = this.addObject(
      `<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream`
    );

    const pageObjId = this.addObject(
      `<< /Type /Page\n/Parent 1 0 R\n/MediaBox [0 0 ${widthPt.toFixed(2)} ${heightPt.toFixed(2)}]\n/Contents ${contentObjId} 0 R\n/Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>\n>>`
    );
    this.pageObjectIds.push(pageObjId);
  }

  build(): Uint8Array {
    let out = '%PDF-1.4\n';

    // Object 1: Pages Catalog Root
    const kidsStr = this.pageObjectIds.map((id) => `${id} 0 R`).join(' ');
    const pagesObj = `<< /Type /Pages\n/Kids [${kidsStr}]\n/Count ${this.pageObjectIds.length}\n>>`;

    // We place Pages object at index 0 (Object 1)
    const allObjs = [pagesObj, ...this.objects];

    // Build actual PDF stream with xref
    let currentOffset = Buffer.byteLength(out, 'utf-8');
    const actualOffsets: number[] = [];

    for (let i = 0; i < allObjs.length; i++) {
      actualOffsets.push(currentOffset);
      const objHeader = `${i + 1} 0 obj\n${allObjs[i]}\nendobj\n`;
      out += objHeader;
      currentOffset += Buffer.byteLength(objHeader, 'utf-8');
    }

    // Catalog object (id = allObjs.length + 1)
    const catalogId = allObjs.length + 1;
    actualOffsets.push(currentOffset);
    const catalogObj = `${catalogId} 0 obj\n<< /Type /Catalog /Pages 1 0 R >>\nendobj\n`;
    out += catalogObj;
    currentOffset += Buffer.byteLength(catalogObj, 'utf-8');

    // xref table
    const startXref = currentOffset;
    out += `xref\n0 ${catalogId + 1}\n0000000000 65535 f \n`;
    for (const off of actualOffsets) {
      out += `${off.toString().padStart(10, '0')} 00000 n \n`;
    }

    out += `trailer\n<< /Size ${catalogId + 1} /Root ${catalogId} 0 R >>\nstartxref\n${startXref}\n%%EOF`;
    return Buffer.from(out, 'utf-8');
  }
}

/**
 * Convert an SVG path string into PDF path operators (`m`, `l`, `c`, `h`),
 * transforming mm pattern coordinates to PDF points and flipping Y downward from `topPdfY`.
 */
function svgPathToPdfCommands(
  d: string,
  toPdfX: (x: number) => number,
  toPdfY: (y: number) => number
): string {
  const segments = parseSvgPath(d);
  if (segments.length === 0) return '';

  const cmds: string[] = [];
  let curX = 0;
  let curY = 0;

  for (const seg of segments) {
    if (seg.type === 'M') {
      curX = seg.to.x;
      curY = seg.to.y;
      cmds.push(`${pdfNum(toPdfX(curX))} ${pdfNum(toPdfY(curY))} m`);
    } else if (seg.type === 'L') {
      curX = seg.to.x;
      curY = seg.to.y;
      cmds.push(`${pdfNum(toPdfX(curX))} ${pdfNum(toPdfY(curY))} l`);
    } else if (seg.type === 'Q') {
      // Exact quadratic-to-cubic Bézier conversion
      const c1x = curX + (2 / 3) * (seg.c1.x - curX);
      const c1y = curY + (2 / 3) * (seg.c1.y - curY);
      const c2x = seg.to.x + (2 / 3) * (seg.c1.x - seg.to.x);
      const c2y = seg.to.y + (2 / 3) * (seg.c1.y - seg.to.y);
      curX = seg.to.x;
      curY = seg.to.y;
      cmds.push(
        `${pdfNum(toPdfX(c1x))} ${pdfNum(toPdfY(c1y))} ${pdfNum(toPdfX(c2x))} ${pdfNum(toPdfY(c2y))} ${pdfNum(toPdfX(curX))} ${pdfNum(toPdfY(curY))} c`
      );
    } else if (seg.type === 'C') {
      curX = seg.to.x;
      curY = seg.to.y;
      cmds.push(
        `${pdfNum(toPdfX(seg.c1.x))} ${pdfNum(toPdfY(seg.c1.y))} ${pdfNum(toPdfX(seg.c2.x))} ${pdfNum(toPdfY(seg.c2.y))} ${pdfNum(toPdfX(curX))} ${pdfNum(toPdfY(curY))} c`
      );
    } else if (seg.type === 'Z') {
      cmds.push('h');
    }
  }

  return cmds.join('\n') + '\nS';
}

/**
 * Render all pattern geometry layers into PDF stream commands anchored to `(originPdfX, topPdfY)`.
 */
function buildPdfPatternGeometryStream(
  draftResult: any,
  bounds: ComputedBounds,
  originPdfX: number,
  topPdfY: number
): string {
  const toPdfX = (xMm: number) => originPdfX + (xMm - bounds.minX) * PT_PER_MM;
  const toPdfY = (yMm: number) => topPdfY - (yMm - bounds.minY) * PT_PER_MM;

  const chunks: string[] = [];

  // 1. Light Construction Lines
  if (Array.isArray(draftResult?.constructionLines) && draftResult.constructionLines.length > 0) {
    chunks.push('0.76 0.80 0.86 RG 0.40 w [3 3] 0 d');
    for (const line of draftResult.constructionLines) {
      if (!line?.from || !line?.to) continue;
      chunks.push(
        `${pdfNum(toPdfX(line.from.x))} ${pdfNum(toPdfY(line.from.y))} m ${pdfNum(toPdfX(line.to.x))} ${pdfNum(toPdfY(line.to.y))} l S`
      );
    }
  }

  // 2. Seam Allowance Contours (dashed crimson)
  if (Array.isArray(draftResult?.seamAllowanceContours) && draftResult.seamAllowanceContours.length > 0) {
    chunks.push('0.86 0.15 0.15 RG 0.80 w [4 3] 0 d');
    for (const saPath of draftResult.seamAllowanceContours) {
      if (typeof saPath === 'string') {
        const op = svgPathToPdfCommands(saPath, toPdfX, toPdfY);
        if (op) chunks.push(op);
      }
    }
  }

  // 3. Pattern Cut Contours (crisp solid dark navy)
  if (Array.isArray(draftResult?.contours) && draftResult.contours.length > 0) {
    chunks.push('0.06 0.09 0.16 RG 1.35 w [] 0 d');
    for (const contourPath of draftResult.contours) {
      if (typeof contourPath === 'string') {
        const op = svgPathToPdfCommands(contourPath, toPdfX, toPdfY);
        if (op) chunks.push(op);
      }
    }
  }

  // 4. Darts (solid blue)
  if (Array.isArray(draftResult?.darts) && draftResult.darts.length > 0) {
    chunks.push('0.15 0.39 0.92 RG 0.75 w [] 0 d');
    for (const dartPts of draftResult.darts) {
      if (!Array.isArray(dartPts) || dartPts.length < 2) continue;
      const pathOps = dartPts.map((pt, idx) =>
        `${pdfNum(toPdfX(pt.x))} ${pdfNum(toPdfY(pt.y))} ${idx === 0 ? 'm' : 'l'}`
      );
      if (dartPts.length >= 4) pathOps.push('h');
      pathOps.push('S');
      chunks.push(pathOps.join('\n'));
    }
  }

  // 5. Grainlines with arrowheads (emerald green)
  if (Array.isArray(draftResult?.grainlines) && draftResult.grainlines.length > 0) {
    chunks.push('0.02 0.59 0.41 RG 0.85 w [] 0 d');
    for (const gl of draftResult.grainlines) {
      if (!gl?.from || !gl?.to) continue;
      const x1 = toPdfX(gl.from.x);
      const y1 = toPdfY(gl.from.y);
      const x2 = toPdfX(gl.to.x);
      const y2 = toPdfY(gl.to.y);
      chunks.push(`${pdfNum(x1)} ${pdfNum(y1)} m ${pdfNum(x2)} ${pdfNum(y2)} l S`);

      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len > 10) {
        const ux = dx / len;
        const uy = dy / len;
        const px = -uy;
        const py = ux;
        const aw = 8;
        const ah = 4;
        chunks.push(
          `${pdfNum(x1 + ux * aw + px * ah)} ${pdfNum(y1 + uy * aw + py * ah)} m ${pdfNum(x1)} ${pdfNum(y1)} l ${pdfNum(x1 + ux * aw - px * ah)} ${pdfNum(y1 + uy * aw - py * ah)} l S`
        );
        chunks.push(
          `${pdfNum(x2 - ux * aw + px * ah)} ${pdfNum(y2 - uy * aw + py * ah)} m ${pdfNum(x2)} ${pdfNum(y2)} l ${pdfNum(x2 - ux * aw - px * ah)} ${pdfNum(y2 - uy * aw - py * ah)} l S`
        );
      }
    }
  }

  // 6. Tailoring Notches (5mm perpendicular tick marks in red)
  if (Array.isArray(draftResult?.notches) && draftResult.notches.length > 0) {
    chunks.push('0.86 0.15 0.15 RG 1.00 w [] 0 d');
    for (const n of draftResult.notches) {
      if (!n || !Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
      const angleRad = (((n.angle ?? 0) as number) * Math.PI) / 180;
      const x2 = n.x + Math.cos(angleRad) * 5;
      const y2 = n.y + Math.sin(angleRad) * 5;
      chunks.push(
        `${pdfNum(toPdfX(n.x))} ${pdfNum(toPdfY(n.y))} m ${pdfNum(toPdfX(x2))} ${pdfNum(toPdfY(y2))} l S`
      );
    }
  }

  return chunks.join('\n');
}

function drawCrosshairAndDiamond(cx: number, cy: number, size: number = 6): string {
  const s = size;
  const d = size * 0.65;
  return [
    `${pdfNum(cx - s)} ${pdfNum(cy)} m ${pdfNum(cx + s)} ${pdfNum(cy)} l S`,
    `${pdfNum(cx)} ${pdfNum(cy - s)} m ${pdfNum(cx)} ${pdfNum(cy + s)} l S`,
    `${pdfNum(cx)} ${pdfNum(cy + d)} m ${pdfNum(cx + d)} ${pdfNum(cy)} l ${pdfNum(cx)} ${pdfNum(cy - d)} l ${pdfNum(cx - d)} ${pdfNum(cy)} l h S`,
  ].join('\n');
}

export async function exportA4TiledPdf(draftResult: any): Promise<Uint8Array> {
  const bounds = computePatternBounds(draftResult);
  const tiling = calculateA4Tiling(bounds.width, bounds.height);

  const doc = new SimplePdfDocument();
  const a4WidthPt = 210.0 * PT_PER_MM;
  const a4HeightPt = 297.0 * PT_PER_MM;
  const marginPt = 10.0 * PT_PER_MM;
  const effWidthPt = 190.0 * PT_PER_MM;
  const effHeightPt = 277.0 * PT_PER_MM;
  const topEdgePt = a4HeightPt - marginPt;
  const rightEdgePt = marginPt + effWidthPt;

  const patternStream = buildPdfPatternGeometryStream(draftResult, bounds, marginPt, topEdgePt);
  const blockType = String(draftResult?.blockType || 'PATTERN');
  const method = String(draftResult?.method || 'MULLER');

  for (const page of tiling.pages) {
    const parts: string[] = ['q'];

    // 1. Draw outer cut boundary margin (dashed line)
    parts.push(`0.50 w [2 2] 0 d 0.70 0.70 0.70 RG`);
    parts.push(`${pdfNum(marginPt)} ${pdfNum(marginPt)} ${pdfNum(effWidthPt)} ${pdfNum(effHeightPt)} re S`);

    // 2. Corner alignment crosshairs & diamonds for accurate sheet taping
    parts.push(`0.60 w [] 0 d 0.25 0.30 0.40 RG`);
    parts.push(drawCrosshairAndDiamond(marginPt, marginPt));
    parts.push(drawCrosshairAndDiamond(rightEdgePt, marginPt));
    parts.push(drawCrosshairAndDiamond(marginPt, topEdgePt));
    parts.push(drawCrosshairAndDiamond(rightEdgePt, topEdgePt));

    // Edge midpoint taping alignment marks for adjacent neighbors
    if (page.hasTopNeighbor) {
      parts.push(drawCrosshairAndDiamond(marginPt + effWidthPt / 2, topEdgePt, 4.5));
    }
    if (page.hasBottomNeighbor) {
      parts.push(drawCrosshairAndDiamond(marginPt + effWidthPt / 2, marginPt, 4.5));
    }
    if (page.hasLeftNeighbor) {
      parts.push(drawCrosshairAndDiamond(marginPt, marginPt + effHeightPt / 2, 4.5));
    }
    if (page.hasRightNeighbor) {
      parts.push(drawCrosshairAndDiamond(rightEdgePt, marginPt + effHeightPt / 2, 4.5));
    }

    // 3. Draw clipped & tile-translated pattern geometry at exact 1:1 scale
    if (patternStream.length > 0) {
      parts.push('q');
      parts.push(`${pdfNum(marginPt)} ${pdfNum(marginPt)} ${pdfNum(effWidthPt)} ${pdfNum(effHeightPt)} re W n`);
      parts.push(
        `1 0 0 1 ${( -page.xOffsetMm * PT_PER_MM).toFixed(3)} ${(page.yOffsetMm * PT_PER_MM).toFixed(3)} cm`
      );
      parts.push(patternStream);
      parts.push('Q');
    }

    // 4. Draw page grid label in header
    parts.push(
      `BT /F1 9 Tf 0.15 0.15 0.15 rg ${pdfNum(marginPt + 8)} ${pdfNum(topEdgePt - 14)} Td (${escapePdfText(`${page.indexLabel} / ${tiling.cols}x${tiling.rows} - ${blockType} [${method}]`)}) Tj ET`
    );

    // 5. On page A1, render the verified 5cm x 5cm calibration square (141.73pt x 141.73pt)
    if (page.indexLabel === 'A1') {
      const sqWidthPt = 50.0 * PT_PER_MM;
      const sqX = marginPt + 12;
      const sqY = marginPt + 12;
      parts.push(`[] 0 d 0.15 0.39 0.92 RG 0.60 w`);
      parts.push(`${pdfNum(sqX)} ${pdfNum(sqY)} ${pdfNum(sqWidthPt)} ${pdfNum(sqWidthPt)} re S`);
      parts.push(
        `BT /F1 8 Tf 0.15 0.39 0.92 rg ${pdfNum(sqX + 6)} ${pdfNum(sqY + sqWidthPt / 2)} Td (5cm x 5cm Calibration Square) Tj ET`
      );
    }

    parts.push('Q');
    doc.addPage(a4WidthPt, a4HeightPt, parts.join('\n'));
  }

  return doc.build();
}

export async function exportA0PlotterPdf(draftResult: any): Promise<Uint8Array> {
  const bounds = computePatternBounds(draftResult);
  const marginMm = 20.0;
  const headerReserveMm = 70.0;

  const sheetWidthMm = Math.max(841.0, Math.ceil(bounds.width + marginMm * 2));
  const sheetHeightMm = Math.max(1189.0, Math.ceil(bounds.height + marginMm * 2 + headerReserveMm));

  const sheetWidthPt = sheetWidthMm * PT_PER_MM;
  const sheetHeightPt = sheetHeightMm * PT_PER_MM;
  const marginPt = marginMm * PT_PER_MM;
  const patternTopPt = sheetHeightPt - (marginMm + headerReserveMm) * PT_PER_MM;

  const doc = new SimplePdfDocument();
  const parts: string[] = ['q'];

  // Sheet border
  parts.push('0.50 w [4 4] 0 d 0.80 0.82 0.86 RG');
  parts.push(
    `${pdfNum(marginPt * 0.5)} ${pdfNum(marginPt * 0.5)} ${pdfNum(sheetWidthPt - marginPt)} ${pdfNum(sheetHeightPt - marginPt)} re S`
  );

  // Metadata header
  const blockType = String(draftResult?.blockType || 'PATTERN');
  const method = String(draftResult?.method || 'MULLER');
  const fitPref = String(draftResult?.fitPreference || 'CLASSIC');
  const saCm = Number(draftResult?.seamAllowanceCm || 0);
  const dateStr = new Date().toISOString().slice(0, 10);

  parts.push(
    `BT /F1 14 Tf 0 0 0 rg ${pdfNum(marginPt)} ${pdfNum(sheetHeightPt - marginPt - 16)} Td (${escapePdfText(`Dooz Pattern Plotter - ${blockType} [${method}]`)}) Tj ET`
  );
  parts.push(
    `BT /F1 10 Tf 0.25 0.30 0.40 rg ${pdfNum(marginPt)} ${pdfNum(sheetHeightPt - marginPt - 34)} Td (${escapePdfText(`Fit: ${fitPref} | Sheet: ${sheetWidthMm}x${sheetHeightMm}mm | Pattern: ${(bounds.width / 10).toFixed(1)}x${(bounds.height / 10).toFixed(1)}cm${saCm > 0 ? ` | Seam Allowance: ${saCm}cm` : ''} | ${dateStr}`)}) Tj ET`
  );

  // 5cm x 5cm calibration square for roll tension check (top right of header strip)
  const sqWidthPt = 50.0 * PT_PER_MM;
  const sqX = sheetWidthPt - marginPt - sqWidthPt;
  const sqY = sheetHeightPt - marginPt - sqWidthPt;
  parts.push(`[] 0 d 0.15 0.39 0.92 RG 0.70 w`);
  parts.push(`${pdfNum(sqX)} ${pdfNum(sqY)} ${pdfNum(sqWidthPt)} ${pdfNum(sqWidthPt)} re S`);
  parts.push(
    `BT /F1 8 Tf 0.15 0.39 0.92 rg ${pdfNum(sqX + 8)} ${pdfNum(sqY + sqWidthPt / 2)} Td (5cm x 5cm Plotter Check) Tj ET`
  );

  // Full 1:1 pattern geometry
  const patternStream = buildPdfPatternGeometryStream(draftResult, bounds, marginPt, patternTopPt);
  if (patternStream.length > 0) {
    parts.push(patternStream);
  }

  parts.push('Q');
  doc.addPage(sheetWidthPt, sheetHeightPt, parts.join('\n'));
  return doc.build();
}
