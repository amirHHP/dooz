/**
 * Dooz Drafting Engine - ASTM D6673 / AAMA-251 Layered DXF CAD Exporter
 */

import { computePatternBounds, Point2D, sampleSvgPath } from './geometry';

function dxfFmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(3) : '0.000';
}

function dxfLine(layer: string, x1: number, y1: number, x2: number, y2: number): string {
  return `0\nLINE\n8\n${layer}\n10\n${dxfFmt(x1)}\n20\n${dxfFmt(y1)}\n30\n0.0\n11\n${dxfFmt(x2)}\n21\n${dxfFmt(y2)}\n31\n0.0`;
}

function dxfPolyline(layer: string, pts: Array<{ x: number; y: number }>, closed: boolean): string {
  if (pts.length < 2) return '';
  const lines: string[] = [
    `0\nPOLYLINE\n8\n${layer}\n66\n1\n70\n${closed ? 1 : 0}\n10\n0.0\n20\n0.0\n30\n0.0`,
  ];
  for (const pt of pts) {
    lines.push(`0\nVERTEX\n8\n${layer}\n10\n${dxfFmt(pt.x)}\n20\n${dxfFmt(pt.y)}\n30\n0.0`);
  }
  lines.push(`0\nSEQEND\n8\n${layer}`);
  return lines.join('\n');
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string {
  const safeText = String(text).replace(/[\r\n]+/g, ' ');
  return `0\nTEXT\n8\n${layer}\n10\n${dxfFmt(x)}\n20\n${dxfFmt(y)}\n30\n0.0\n40\n${dxfFmt(height)}\n1\n${safeText}`;
}

function dxfPoint(layer: string, x: number, y: number): string {
  return `0\nPOINT\n8\n${layer}\n10\n${dxfFmt(x)}\n20\n${dxfFmt(y)}\n30\n0.0`;
}

export function generateAAMADxf(draftResult: any): string {
  const blockType = String(draftResult?.blockType || 'PATTERN');
  const method = String(draftResult?.method || 'MULLER');
  const fitPreference = String(draftResult?.fitPreference || 'CLASSIC');
  const saCm = Number(draftResult?.seamAllowanceCm || 0);

  const bounds = computePatternBounds(draftResult);
  // Flip Y into upright CAD Cartesian coordinates (1 unit = 1 mm)
  const toCadPt = (pt: { x: number; y: number }): { x: number; y: number } => ({
    x: pt.x - bounds.minX,
    y: bounds.maxY - pt.y,
  });

  const entities: string[] = [];

  // Layer 1: Cut Contours (sampled Bezier curves into smooth AAMA POLYLINE)
  if (Array.isArray(draftResult?.contours)) {
    for (const contourPath of draftResult.contours) {
      if (typeof contourPath !== 'string') continue;
      const { points, closed } = sampleSvgPath(contourPath, 24);
      if (points.length >= 2) {
        const cadPts = points.map(toCadPt);
        entities.push(dxfPolyline('1', cadPts, closed));
      }
    }
  }

  // Layer 2: Seam Allowance Contours (when seamAllowanceCm > 0)
  if (Array.isArray(draftResult?.seamAllowanceContours)) {
    for (const saPath of draftResult.seamAllowanceContours) {
      if (typeof saPath !== 'string') continue;
      const { points, closed } = sampleSvgPath(saPath, 20);
      if (points.length >= 2) {
        const cadPts = points.map(toCadPt);
        entities.push(dxfPolyline('2', cadPts, closed));
      }
    }
  }

  // Layer 3: Internal Construction Lines (custom CUT lines route to Layer 1)
  if (Array.isArray(draftResult?.constructionLines)) {
    for (const line of draftResult.constructionLines) {
      if (!line?.from || !line?.to) continue;
      const p1 = toCadPt(line.from);
      const p2 = toCadPt(line.to);
      const targetLayer = line.customKind === 'CUT' ? '1' : '3';
      entities.push(dxfLine(targetLayer, p1.x, p1.y, p2.x, p2.y));
    }
  }

  // Layer 8: Internal Darts
  if (Array.isArray(draftResult?.darts)) {
    for (const dartPts of draftResult.darts) {
      if (!Array.isArray(dartPts) || dartPts.length < 2) continue;
      const cadPts = dartPts.map((p: Point2D) => toCadPt(p));
      entities.push(dxfPolyline('8', cadPts, dartPts.length >= 4));
    }
  }

  // Layer 7: Grainlines as LINE entities (with directional ticks)
  const grainlinesList =
    Array.isArray(draftResult?.grainlines) && draftResult.grainlines.length > 0
      ? draftResult.grainlines
      : [
          {
            from: { x: bounds.minX + bounds.width / 2, y: bounds.minY + 30 },
            to: { x: bounds.minX + bounds.width / 2, y: bounds.maxY - 30 },
          },
        ];

  for (const gl of grainlinesList) {
    if (!gl?.from || !gl?.to) continue;
    const p1 = toCadPt(gl.from);
    const p2 = toCadPt(gl.to);
    entities.push(dxfLine('7', p1.x, p1.y, p2.x, p2.y));
    // Arrowhead ticks (4mm wings)
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len > 10) {
      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;
      entities.push(dxfLine('7', p1.x, p1.y, p1.x + ux * 6 + px * 3, p1.y + uy * 6 + py * 3));
      entities.push(dxfLine('7', p1.x, p1.y, p1.x + ux * 6 - px * 3, p1.y + uy * 6 - py * 3));
      entities.push(dxfLine('7', p2.x, p2.y, p2.x - ux * 6 + px * 3, p2.y - uy * 6 + py * 3));
      entities.push(dxfLine('7', p2.x, p2.y, p2.x - ux * 6 - px * 3, p2.y - uy * 6 - py * 3));
    }
  }

  // Layer 4: Tailoring Notches (perpendicular 5mm LINE ticks + POINT)
  if (Array.isArray(draftResult?.notches)) {
    for (const n of draftResult.notches) {
      if (!n || !Number.isFinite(n.x) || !Number.isFinite(n.y)) continue;
      const p1 = toCadPt(n);
      const angleRad = (((n.angle ?? 0) as number) * Math.PI) / 180;
      const p2 = toCadPt({
        x: n.x + Math.cos(angleRad) * 5,
        y: n.y + Math.sin(angleRad) * 5,
      });
      entities.push(dxfPoint('4', p1.x, p1.y));
      entities.push(dxfLine('4', p1.x, p1.y, p2.x, p2.y));
    }
  }

  // Layer 5: Piece Metadata TEXT & Key Point Annotations
  const headerX = Math.max(20, bounds.width * 0.08);
  const headerY = Math.max(20, bounds.height - 25);
  entities.push(dxfText('5', headerX, headerY, 8.0, `${blockType} - ${method}`));
  entities.push(
    dxfText(
      '5',
      headerX,
      headerY - 14,
      5.0,
      `FIT: ${fitPreference} | WIDTH: ${(bounds.width / 10).toFixed(1)}cm x HEIGHT: ${(bounds.height / 10).toFixed(1)}cm${saCm > 0 ? ` | SA: ${saCm}cm` : ''}`
    )
  );

  // Layer 6: Reference 5cm x 5cm calibration square in DXF
  entities.push(
    dxfPolyline(
      '6',
      [
        { x: 0, y: -60 },
        { x: 50, y: -60 },
        { x: 50, y: -10 },
        { x: 0, y: -10 },
      ],
      true
    )
  );
  entities.push(dxfText('5', 5, -38, 4.0, '50x50mm Calibration'));

  const layerDefs = [
    { name: '1', color: 7 },
    { name: '2', color: 1 },
    { name: '3', color: 3 },
    { name: '4', color: 2 },
    { name: '5', color: 4 },
    { name: '6', color: 1 },
    { name: '7', color: 3 },
    { name: '8', color: 5 },
  ]
    .map((l) => `0\nLAYER\n2\n${l.name}\n70\n0\n62\n${l.color}`)
    .join('\n');

  const entitiesBlock = entities.filter(Boolean).join('\n');

  return `0
SECTION
2
HEADER
9
$INSUNITS
70
4
9
$MEASUREMENT
70
1
0
ENDSEC
0
SECTION
2
TABLES
0
TABLE
2
LAYER
${layerDefs}
0
ENDTAB
0
ENDSEC
0
SECTION
2
ENTITIES
${entitiesBlock}
0
ENDSEC
0
EOF`;
}
