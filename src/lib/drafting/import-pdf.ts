/**
 * Lightweight zero-dependency PDF metadata inspector for uploaded pattern sheets.
 * Extracts page count and MediaBox physical dimensions (A4 vs A0 plotter detection).
 */

const PT_PER_MM = 2.834645669;

export interface PdfInspectionResult {
  valid: boolean;
  pageCount: number;
  widthMm: number;
  heightMm: number;
  paperKind: 'A4' | 'A0_OR_PLOTTER' | 'CUSTOM';
  paperLabelFa: string;
}

export function inspectPdfBuffer(data: Uint8Array | Buffer | string): PdfInspectionResult {
  const text =
    typeof data === 'string'
      ? data
      : new TextDecoder('latin1').decode(data);

  if (!text.startsWith('%PDF')) {
    return {
      valid: false,
      pageCount: 0,
      widthMm: 0,
      heightMm: 0,
      paperKind: 'CUSTOM',
      paperLabelFa: 'فایل PDF معتبر نیست',
    };
  }

  // Page count: prefer /Type /Pages ... /Count N or count /Type /Page
  let pageCount = 0;
  const pagesCountMatch = text.match(/\/Type\s*\/Pages[\s\S]{0,200}?\/Count\s+(\d+)/);
  if (pagesCountMatch) {
    pageCount = parseInt(pagesCountMatch[1], 10) || 0;
  }
  if (pageCount === 0) {
    const pageMatches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    pageCount = pageMatches ? pageMatches.length : 1;
  }

  // Extract first MediaBox [x0 y0 x1 y1]
  let widthMm = 210;
  let heightMm = 297;
  const mediaBoxMatch = text.match(
    /\/MediaBox\s*\[\s*([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s*\]/
  );
  if (mediaBoxMatch) {
    const x0 = parseFloat(mediaBoxMatch[1]) || 0;
    const y0 = parseFloat(mediaBoxMatch[2]) || 0;
    const x1 = parseFloat(mediaBoxMatch[3]) || 595;
    const y1 = parseFloat(mediaBoxMatch[4]) || 842;
    widthMm = Math.round(Math.abs(x1 - x0) / PT_PER_MM);
    heightMm = Math.round(Math.abs(y1 - y0) / PT_PER_MM);
  }

  const maxSide = Math.max(widthMm, heightMm);
  const minSide = Math.min(widthMm, heightMm);

  let paperKind: PdfInspectionResult['paperKind'] = 'CUSTOM';
  let paperLabelFa = `${(widthMm / 10).toFixed(1)} × ${(heightMm / 10).toFixed(1)} سانتی‌متر`;

  if (Math.abs(minSide - 210) <= 12 && Math.abs(maxSide - 297) <= 12) {
    paperKind = 'A4';
    paperLabelFa = 'کاغذ استاندارد خانگی A4';
  } else if (minSide >= 594 || maxSide >= 841) {
    paperKind = 'A0_OR_PLOTTER';
    paperLabelFa = 'رول پلاتر عریض (A0 / A1)';
  }

  return {
    valid: true,
    pageCount,
    widthMm,
    heightMm,
    paperKind,
    paperLabelFa,
  };
}
