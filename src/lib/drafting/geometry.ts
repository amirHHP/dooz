/**
 * Dooz Drafting Engine - 2D Vector & Bézier Geometry Library
 * Pure computational geometry for pattern cutting and verification.
 */

export class Point2D {
  public x: number;
  public y: number;
  public label: string;

  constructor(x: number, y: number, label: string = '') {
    this.x = Number(x);
    this.y = Number(y);
    this.label = label;
  }

  clone(): Point2D {
    return new Point2D(this.x, this.y, this.label);
  }

  dist(other: Point2D): number {
    const dx = this.x - other.x;
    const dy = this.y - other.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  add(other: Point2D): Point2D {
    return new Point2D(this.x + other.x, this.y + other.y);
  }

  sub(other: Point2D): Point2D {
    return new Point2D(this.x - other.x, this.y - other.y);
  }

  scale(factor: number): Point2D {
    return new Point2D(this.x * factor, this.y * factor);
  }

  dot(other: Point2D): number {
    return this.x * other.x + this.y * other.y;
  }

  cross(other: Point2D): number {
    return this.x * other.y - this.y * other.x;
  }

  length(): number {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }

  normalize(): Point2D {
    const len = this.length();
    if (len === 0) return new Point2D(0, 0);
    return new Point2D(this.x / len, this.y / len);
  }

  normal(): Point2D {
    // Perpendicular normal vector (-y, x)
    const len = this.length();
    if (len === 0) return new Point2D(0, 0);
    return new Point2D(-this.y / len, this.x / len);
  }
}

export class CubicBezier {
  public p0: Point2D;
  public c1: Point2D;
  public c2: Point2D;
  public p3: Point2D;

  constructor(p0: Point2D, c1: Point2D, c2: Point2D, p3: Point2D) {
    this.p0 = new Point2D(p0.x, p0.y);
    this.c1 = new Point2D(c1.x, c1.y);
    this.c2 = new Point2D(c2.x, c2.y);
    this.p3 = new Point2D(p3.x, p3.y);
  }

  evaluate(t: number): Point2D {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;

    const x = uuu * this.p0.x + 3 * uu * t * this.c1.x + 3 * u * tt * this.c2.x + ttt * this.p3.x;
    const y = uuu * this.p0.y + 3 * uu * t * this.c1.y + 3 * u * tt * this.c2.y + ttt * this.p3.y;
    return new Point2D(x, y);
  }

  derivative(t: number): Point2D {
    const u = 1 - t;
    const dx = 3 * u * u * (this.c1.x - this.p0.x) + 6 * u * t * (this.c2.x - this.c1.x) + 3 * t * t * (this.p3.x - this.c2.x);
    const dy = 3 * u * u * (this.c1.y - this.p0.y) + 6 * u * t * (this.c2.y - this.c1.y) + 3 * t * t * (this.p3.y - this.c2.y);
    return new Point2D(dx, dy);
  }

  arcLength(segments: number = 64): number {
    let len = 0;
    let prev = this.evaluate(0);
    for (let i = 1; i <= segments; i++) {
      const curr = this.evaluate(i / segments);
      len += prev.dist(curr);
      prev = curr;
    }
    return len;
  }
}

export class QuadraticBezier {
  public p0: Point2D;
  public c1: Point2D;
  public p2: Point2D;

  constructor(p0: Point2D, c1: Point2D, p2: Point2D) {
    this.p0 = new Point2D(p0.x, p0.y);
    this.c1 = new Point2D(c1.x, c1.y);
    this.p2 = new Point2D(p2.x, p2.y);
  }

  evaluate(t: number): Point2D {
    const u = 1 - t;
    const x = u * u * this.p0.x + 2 * u * t * this.c1.x + t * t * this.p2.x;
    const y = u * u * this.p0.y + 2 * u * t * this.c1.y + t * t * this.p2.y;
    return new Point2D(x, y);
  }

  arcLength(segments: number = 64): number {
    let len = 0;
    let prev = this.evaluate(0);
    for (let i = 1; i <= segments; i++) {
      const curr = this.evaluate(i / segments);
      len += prev.dist(curr);
      prev = curr;
    }
    return len;
  }
}

export type PathSegment =
  | { type: 'M'; to: Point2D }
  | { type: 'L'; to: Point2D }
  | { type: 'Q'; c1: Point2D; to: Point2D }
  | { type: 'C'; c1: Point2D; c2: Point2D; to: Point2D }
  | { type: 'Z' };

/**
 * Parse an SVG path string (`M`, `L`, `Q`, `C`, `H`, `V`, `Z` and lowercase relative variants)
 * into absolute geometric path segments.
 */
export function parseSvgPath(d: string): PathSegment[] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) || [];
  const segments: PathSegment[] = [];
  let idx = 0;
  let cmd = '';
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  const isCmd = (tok: string) => /^[a-zA-Z]$/.test(tok);
  const nextNum = (): number => {
    const val = parseFloat(tokens[idx++] || '0');
    return Number.isFinite(val) ? val : 0;
  };

  while (idx < tokens.length) {
    if (isCmd(tokens[idx])) {
      cmd = tokens[idx++];
      if (cmd === 'Z' || cmd === 'z') {
        segments.push({ type: 'Z' });
        curX = startX;
        curY = startY;
        continue;
      }
    } else if (!cmd) {
      idx++;
      continue;
    }

    const rel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();

    if (upper === 'M') {
      const x = nextNum() + (rel ? curX : 0);
      const y = nextNum() + (rel ? curY : 0);
      curX = x;
      curY = y;
      startX = x;
      startY = y;
      segments.push({ type: 'M', to: new Point2D(x, y) });
      // Subsequent coordinate pairs after M are implicit L/l
      cmd = rel ? 'l' : 'L';
    } else if (upper === 'L') {
      const x = nextNum() + (rel ? curX : 0);
      const y = nextNum() + (rel ? curY : 0);
      curX = x;
      curY = y;
      segments.push({ type: 'L', to: new Point2D(x, y) });
    } else if (upper === 'H') {
      const x = nextNum() + (rel ? curX : 0);
      curX = x;
      segments.push({ type: 'L', to: new Point2D(curX, curY) });
    } else if (upper === 'V') {
      const y = nextNum() + (rel ? curY : 0);
      curY = y;
      segments.push({ type: 'L', to: new Point2D(curX, curY) });
    } else if (upper === 'Q') {
      const c1x = nextNum() + (rel ? curX : 0);
      const c1y = nextNum() + (rel ? curY : 0);
      const x = nextNum() + (rel ? curX : 0);
      const y = nextNum() + (rel ? curY : 0);
      curX = x;
      curY = y;
      segments.push({ type: 'Q', c1: new Point2D(c1x, c1y), to: new Point2D(x, y) });
    } else if (upper === 'C') {
      const c1x = nextNum() + (rel ? curX : 0);
      const c1y = nextNum() + (rel ? curY : 0);
      const c2x = nextNum() + (rel ? curX : 0);
      const c2y = nextNum() + (rel ? curY : 0);
      const x = nextNum() + (rel ? curX : 0);
      const y = nextNum() + (rel ? curY : 0);
      curX = x;
      curY = y;
      segments.push({
        type: 'C',
        c1: new Point2D(c1x, c1y),
        c2: new Point2D(c2x, c2y),
        to: new Point2D(x, y),
      });
    } else {
      // Unknown command token, advance safely
      idx++;
    }
  }

  return segments;
}

/**
 * Sample an SVG path string into polyline points (approximating Q and C curves smoothly).
 */
export function sampleSvgPath(
  d: string,
  bezierSamples: number = 24
): { points: Point2D[]; closed: boolean } {
  const segments = parseSvgPath(d);
  const rawPts: Point2D[] = [];
  let cur = new Point2D(0, 0);
  let closed = false;

  for (const seg of segments) {
    if (seg.type === 'M') {
      cur = seg.to;
      rawPts.push(cur);
    } else if (seg.type === 'L') {
      cur = seg.to;
      rawPts.push(cur);
    } else if (seg.type === 'Q') {
      const quad = new QuadraticBezier(cur, seg.c1, seg.to);
      for (let i = 1; i <= bezierSamples; i++) {
        rawPts.push(quad.evaluate(i / bezierSamples));
      }
      cur = seg.to;
    } else if (seg.type === 'C') {
      const cubic = new CubicBezier(cur, seg.c1, seg.c2, seg.to);
      for (let i = 1; i <= bezierSamples; i++) {
        rawPts.push(cubic.evaluate(i / bezierSamples));
      }
      cur = seg.to;
    } else if (seg.type === 'Z') {
      closed = true;
    }
  }

  // Deduplicate consecutive near-identical vertices
  const points: Point2D[] = [];
  for (const pt of rawPts) {
    if (points.length === 0 || points[points.length - 1].dist(pt) > 0.02) {
      points.push(pt);
    }
  }
  if (closed && points.length > 1 && points[0].dist(points[points.length - 1]) <= 0.02) {
    points.pop();
  }

  return { points, closed };
}

function signedPolygonArea(pts: Point2D[]): number {
  let area = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

function findEdgeCrossing(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D
): Point2D | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;

  // Quick AABB rejection
  if (
    Math.max(a1.x, a2.x) + 0.05 < Math.min(b1.x, b2.x) ||
    Math.max(b1.x, b2.x) + 0.05 < Math.min(a1.x, a2.x) ||
    Math.max(a1.y, a2.y) + 0.05 < Math.min(b1.y, b2.y) ||
    Math.max(b1.y, b2.y) + 0.05 < Math.min(a1.y, a2.y)
  ) {
    return null;
  }

  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) > 1e-7) {
    const dx = b1.x - a1.x;
    const dy = b1.y - a1.y;
    const t = (dx * dby - dy * dbx) / denom;
    const u = (dx * day - dy * dax) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return new Point2D(a1.x + t * dax, a1.y + t * day);
    }
    return null;
  }

  // Handle collinear opposite-direction overlaps (e.g. pinched narrow darts bridged across waist)
  const lenA = Math.hypot(dax, day);
  const lenB = Math.hypot(dbx, dby);
  if (lenA < 1e-5 || lenB < 1e-5) return null;

  const ux = dax / lenA;
  const uy = day / lenA;
  const vbx = dbx / lenB;
  const vby = dby / lenB;
  if (ux * vbx + uy * vby > -0.99) return null;

  const perpDist = Math.abs((b1.x - a1.x) * uy - (b1.y - a1.y) * ux);
  if (perpDist > 0.05) return null;

  const tb1 = ((b1.x - a1.x) * ux + (b1.y - a1.y) * uy) / lenA;
  const tb2 = ((b2.x - a1.x) * ux + (b2.y - a1.y) * uy) / lenA;
  const lo = Math.max(0, Math.min(tb1, tb2));
  const hi = Math.min(1, Math.max(tb1, tb2));
  if (hi - lo > 1e-4) {
    const tMid = (lo + hi) * 0.5;
    return new Point2D(a1.x + tMid * dax, a1.y + tMid * day);
  }
  return null;
}

function deduplicateClosedPolygon(pts: Point2D[], minDist: number = 0.05): Point2D[] {
  const cleaned: Point2D[] = [];
  for (const pt of pts) {
    if (cleaned.length === 0 || cleaned[cleaned.length - 1].dist(pt) > minDist) {
      cleaned.push(pt);
    }
  }
  while (cleaned.length > 2 && cleaned[0].dist(cleaned[cleaned.length - 1]) <= minDist) {
    cleaned.pop();
  }
  return cleaned;
}

/**
 * Offset a closed SVG path contour outward by `offsetMm` millimeters,
 * resolving concave self-intersection loops (such as waist/bust/shoulder darts).
 */
export function offsetClosedSvgPath(
  d: string,
  offsetMm: number,
  bezierSamples: number = 20
): string {
  if (!Number.isFinite(offsetMm) || offsetMm <= 0) return d;

  const { points } = sampleSvgPath(d, bezierSamples);
  if (points.length < 3) return d;

  const origArea = signedPolygonArea(points);
  if (Math.abs(origArea) < 1e-3) return d;

  // In SVG coordinates (X right, Y down), origArea > 0 means CW so outward normal is (+dy, -dx).
  const sign = origArea > 0 ? 1 : -1;
  const n = points.length;

  const normals: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[i];
    const p1 = points[(i + 1) % n];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      normals.push(new Point2D(0, 0));
    } else {
      normals.push(new Point2D((sign * dy) / len, (sign * -dx) / len));
    }
  }

  let offsetPts: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const prevIdx = (i - 1 + n) % n;
    const nPrev = normals[prevIdx];
    const nNext = normals[i];
    const p = points[i];

    if (nPrev.length() === 0 && nNext.length() === 0) continue;
    if (nPrev.length() === 0) {
      offsetPts.push(new Point2D(p.x + nNext.x * offsetMm, p.y + nNext.y * offsetMm));
      continue;
    }
    if (nNext.length() === 0) {
      offsetPts.push(new Point2D(p.x + nPrev.x * offsetMm, p.y + nPrev.y * offsetMm));
      continue;
    }

    const cross = nPrev.x * nNext.y - nPrev.y * nNext.x;
    const isConvex = sign * cross > 0;
    const bx = nPrev.x + nNext.x;
    const by = nPrev.y + nNext.y;
    const bLen = Math.hypot(bx, by);

    if (bLen > 1e-6) {
      const ux = bx / bLen;
      const uy = by / bLen;
      const cosHalf = ux * nPrev.x + uy * nPrev.y;

      if (isConvex && cosHalf < 0.45) {
        // Bevel sharp convex corners cleanly without oversized spikes
        offsetPts.push(new Point2D(p.x + nPrev.x * offsetMm, p.y + nPrev.y * offsetMm));
        offsetPts.push(new Point2D(p.x + nNext.x * offsetMm, p.y + nNext.y * offsetMm));
      } else {
        const maxMiter = isConvex ? offsetMm * 2.2 : Math.max(250, offsetMm * 14);
        const miterLen = Math.min(offsetMm / Math.max(0.04, cosHalf), maxMiter);
        offsetPts.push(new Point2D(p.x + ux * miterLen, p.y + uy * miterLen));
      }
    } else {
      offsetPts.push(new Point2D(p.x + nPrev.x * offsetMm, p.y + nPrev.y * offsetMm));
      offsetPts.push(new Point2D(p.x + nNext.x * offsetMm, p.y + nNext.y * offsetMm));
    }
  }

  offsetPts = deduplicateClosedPolygon(offsetPts, 0.05);

  // Iteratively trim self-intersecting loops by retaining the dominant outer loop
  let iter = 0;
  while (iter < 200 && offsetPts.length >= 4) {
    iter++;
    const m = offsetPts.length;
    let foundCrossing = false;

    for (let i = 0; i < m && !foundCrossing; i++) {
      const a1 = offsetPts[i];
      const a2 = offsetPts[(i + 1) % m];
      for (let j = i + 2; j < m; j++) {
        if (i === 0 && j === m - 1) continue;
        const b1 = offsetPts[j];
        const b2 = offsetPts[(j + 1) % m];
        const crossPt = findEdgeCrossing(a1, a2, b1, b2);
        if (crossPt) {
          const loop1 = deduplicateClosedPolygon([crossPt, ...offsetPts.slice(i + 1, j + 1)], 0.05);
          const loop2 = deduplicateClosedPolygon(
            [crossPt, ...offsetPts.slice(j + 1), ...offsetPts.slice(0, i + 1)],
            0.05
          );
          const score1 = loop1.length >= 3 ? signedPolygonArea(loop1) * sign : -Infinity;
          const score2 = loop2.length >= 3 ? signedPolygonArea(loop2) * sign : -Infinity;
          offsetPts = score1 >= score2 ? loop1 : loop2;
          foundCrossing = true;
          break;
        }
      }
    }

    if (!foundCrossing) break;
  }

  if (offsetPts.length < 3) return d;

  const commands = offsetPts.map((pt, idx) =>
    `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`
  );
  commands.push('Z');
  return commands.join(' ');
}

export function computeSeamAllowanceContours(
  contours?: string[],
  seamAllowanceCm?: number
): string[] | undefined {
  if (!contours || contours.length === 0) return undefined;
  if (!seamAllowanceCm || !Number.isFinite(seamAllowanceCm) || seamAllowanceCm <= 0) {
    return undefined;
  }
  const offsetMm = seamAllowanceCm * 10;
  return contours.map((c) => offsetClosedSvgPath(c, offsetMm));
}

export interface ComputedBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/**
 * Compute tight outer bounding box in mm across boundingBox, contours, seamAllowanceContours,
 * points, constructionLines, darts, grainlines, and notches.
 */
export function computePatternBounds(draftResult: any): ComputedBounds {
  let minX = Number.isFinite(draftResult?.boundingBox?.minX) ? draftResult.boundingBox.minX : Infinity;
  let minY = Number.isFinite(draftResult?.boundingBox?.minY) ? draftResult.boundingBox.minY : Infinity;
  let maxX =
    Number.isFinite(draftResult?.boundingBox?.minX) && Number.isFinite(draftResult?.boundingBox?.width)
      ? draftResult.boundingBox.minX + draftResult.boundingBox.width
      : -Infinity;
  let maxY =
    Number.isFinite(draftResult?.boundingBox?.minY) && Number.isFinite(draftResult?.boundingBox?.height)
      ? draftResult.boundingBox.minY + draftResult.boundingBox.height
      : -Infinity;

  const expand = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  if (draftResult?.points) {
    for (const pt of Object.values(draftResult.points) as any[]) {
      if (pt) expand(pt.x, pt.y);
    }
  }
  if (Array.isArray(draftResult?.constructionLines)) {
    for (const line of draftResult.constructionLines) {
      if (line?.from) expand(line.from.x, line.from.y);
      if (line?.to) expand(line.to.x, line.to.y);
    }
  }
  if (Array.isArray(draftResult?.grainlines)) {
    for (const gl of draftResult.grainlines) {
      if (gl?.from) expand(gl.from.x, gl.from.y);
      if (gl?.to) expand(gl.to.x, gl.to.y);
    }
  }
  if (Array.isArray(draftResult?.darts)) {
    for (const dart of draftResult.darts) {
      if (Array.isArray(dart)) {
        for (const pt of dart) expand(pt.x, pt.y);
      }
    }
  }
  if (Array.isArray(draftResult?.notches)) {
    for (const n of draftResult.notches) {
      if (n) expand(n.x, n.y);
    }
  }
  const pathLists = [draftResult?.contours, draftResult?.seamAllowanceContours];
  for (const list of pathLists) {
    if (Array.isArray(list)) {
      for (const pathStr of list) {
        if (typeof pathStr === 'string') {
          const { points } = sampleSvgPath(pathStr, 12);
          for (const pt of points) expand(pt.x, pt.y);
        }
      }
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY) || maxX <= minX || maxY <= minY) {
    return {
      minX: 0,
      minY: 0,
      maxX: draftResult?.boundingBox?.width || 800,
      maxY: draftResult?.boundingBox?.height || 1000,
      width: draftResult?.boundingBox?.width || 800,
      height: draftResult?.boundingBox?.height || 1000,
    };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}
