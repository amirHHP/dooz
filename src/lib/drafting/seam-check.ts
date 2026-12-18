/**
 * Seam-Length & Fit Parity Inspector (CAD "Walk Seam" / Tape Measure)
 * Measures actual geometric seam lengths and reports differences in mm
 * so tailors immediately confirm side-seam parity, sleeve ease, and shoulder fit.
 */

import type { PatternGeometry } from '@/types/drafting';
import { sampleSvgPath } from './geometry';

export interface SeamCheckItem {
  id: string;
  labelFa: string;
  primaryLabel: string;
  primaryCm: number;
  secondaryLabel?: string;
  secondaryCm?: number;
  deltaMm?: number;
  status: 'OK' | 'EASE' | 'WARN';
  noteFa: string;
}

function contourPerimeterMm(d: string): number {
  const { points, closed } = sampleSvgPath(d, 20);
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  }
  if (closed && points.length > 2) {
    total += Math.hypot(
      points[0].x - points[points.length - 1].x,
      points[0].y - points[points.length - 1].y
    );
  }
  return total;
}

function distCm(
  a?: { x: number; y: number },
  b?: { x: number; y: number }
): number | null {
  if (!a || !b) return null;
  return Number((Math.hypot(b.x - a.x, b.y - a.y) / 10).toFixed(1));
}

export function computeSeamChecks(
  draftResult: PatternGeometry,
  measurements: Record<string, number>
): SeamCheckItem[] {
  const items: SeamCheckItem[] = [];
  const block = String(draftResult.blockType || '').toUpperCase();
  const pts = draftResult.points || {};

  if (block === 'SKIRT') {
    const backSideCm = draftResult.backSideSeamLength
      ? Number((Number(draftResult.backSideSeamLength) / 10).toFixed(1))
      : distCm(pts.sideWaistBack, pts.sideHem) ?? 0;
    const frontSideCm = draftResult.frontSideSeamLength
      ? Number((Number(draftResult.frontSideSeamLength) / 10).toFixed(1))
      : distCm(pts.sideWaistFront, pts.sideHemFront ?? pts.sideHem) ?? backSideCm;

    if (backSideCm > 0) {
      const deltaMm = Number(((frontSideCm - backSideCm) * 10).toFixed(1));
      items.push({
        id: 'skirt-side-parity',
        labelFa: 'موازنه درز پهلو',
        primaryLabel: 'پشت',
        primaryCm: backSideCm,
        secondaryLabel: 'جلو',
        secondaryCm: frontSideCm,
        deltaMm,
        status: Math.abs(deltaMm) <= 2 ? 'OK' : 'WARN',
        noteFa: Math.abs(deltaMm) <= 2 ? 'کاملاً هم‌قد و آماده دوخت' : 'اختلاف درز پهلو کنترل شود',
      });
    }

    const totalWaistTarget = Number(measurements.waist ?? 70);
    const dartSum = Number(draftResult.Dback || 0) + Number(draftResult.Dfront || 0) + Number(draftResult.Sside || 0);
    items.push({
      id: 'skirt-waist-darts',
      labelFa: 'مجموع ساسون‌های کمر',
      primaryLabel: 'تنگی اعمال‌شده',
      primaryCm: Number(dartSum.toFixed(1)),
      secondaryLabel: 'دور کمر هدف',
      secondaryCm: totalWaistTarget,
      status: 'OK',
      noteFa: `توزیع بین پهلو و ساسون‌های پشت/جلو`,
    });
  } else if (block === 'BODICE') {
    const backShoulder = distCm(pts.backNeck, pts.backShoulderTip);
    const frontShoulder = distCm(pts.frontNeck, pts.frontShoulderTip);
    if (backShoulder && frontShoulder) {
      const deltaMm = Number(((backShoulder - frontShoulder) * 10).toFixed(1));
      items.push({
        id: 'bodice-shoulder',
        labelFa: 'درز سرشانه (با لحاظ پنس)',
        primaryLabel: 'پشت',
        primaryCm: backShoulder,
        secondaryLabel: 'جلو',
        secondaryCm: frontShoulder,
        deltaMm,
        status: Math.abs(deltaMm) <= 15 ? 'OK' : 'EASE',
        noteFa:
          Math.abs(deltaMm) <= 5
            ? 'سرشانه جلو و پشت هم‌طول است'
            : 'تفاوت ناشی از پنس سرشانه / خورد پشت',
      });
    }

    const armholePerimCm = Number(draftResult.totalArmholePerimeter || 0);
    if (armholePerimCm > 0) {
      items.push({
        id: 'bodice-armhole',
        labelFa: 'محیط حلقه آستین',
        primaryLabel: 'حلقه کل',
        primaryCm: Number(armholePerimCm.toFixed(1)),
        status: 'OK',
        noteFa: 'مبنای محاسبه خورد کاپ آستین هم‌سایز',
      });
    }

    const backSideCm = distCm(pts.sideSeamUnderarm, pts.sideHipBack ?? pts.sideHip);
    const frontSideCm = distCm(
      pts.sideSeamUnderarmFront ?? pts.sideSeamUnderarm,
      pts.sideHipFront ?? pts.sideHip
    );
    if (backSideCm && frontSideCm) {
      const deltaMm = Number(((frontSideCm - backSideCm) * 10).toFixed(1));
      items.push({
        id: 'bodice-side-seam',
        labelFa: 'طول درز پهلو (حلقه تا باسن)',
        primaryLabel: 'پشت',
        primaryCm: backSideCm,
        secondaryLabel: 'جلو',
        secondaryCm: frontSideCm,
        deltaMm,
        status: Math.abs(deltaMm) <= 3 ? 'OK' : 'EASE',
        noteFa: Math.abs(deltaMm) <= 3 ? 'پهلو کاملاً تراز است' : 'مقداری جبران طول جلو لحاظ شده',
      });
    }
  } else if (block === 'SLEEVE') {
    const capCm = Number(draftResult.LcapCm || 0);
    const armholeCm = Number(draftResult.AHtot || 0);
    if (capCm > 0 && armholeCm > 0) {
      const easeCm = Number((draftResult.capEaseCm ?? capCm - armholeCm).toFixed(1));
      const easeMm = Number((easeCm * 10).toFixed(1));
      items.push({
        id: 'sleeve-cap-ease',
        labelFa: 'خورد کاپ آستین روی حلقه',
        primaryLabel: 'کاپ آستین',
        primaryCm: Number(capCm.toFixed(1)),
        secondaryLabel: 'حلقه بالاتنه',
        secondaryCm: Number(armholeCm.toFixed(1)),
        deltaMm: easeMm,
        status: easeCm >= 1.5 && easeCm <= 5.5 ? 'EASE' : 'WARN',
        noteFa:
          easeCm >= 1.5 && easeCm <= 5.5
            ? 'مقدار خورد استاندارد و خوش‌فرم روی شانه'
            : 'خورد کاپ را بررسی کنید',
      });
    }
  } else if (block === 'TROUSER') {
    const outseamTarget = Number(measurements.trouserLength ?? 102);
    items.push({
      id: 'trouser-length',
      labelFa: 'قد شلوار از پهلو',
      primaryLabel: 'قد کادر',
      primaryCm: Number((draftResult.boundingBox.height / 10).toFixed(1)),
      secondaryLabel: 'هدف',
      secondaryCm: outseamTarget,
      status: 'OK',
      noteFa: 'شامل ارتفاع دمپا و کمر برش‌خورده',
    });
  }

  // Always show total cut perimeter across pieces
  const contours = draftResult.contours || [];
  if (contours.length > 0) {
    const totalPerimCm = Number(
      (contours.reduce((acc, d) => acc + contourPerimeterMm(d), 0) / 10).toFixed(1)
    );
    items.push({
      id: 'total-cut-perimeter',
      labelFa: `مجموع دور برش (${contours.length} تکه)`,
      primaryLabel: 'کل محیط برش',
      primaryCm: totalPerimCm,
      status: 'OK',
      noteFa: 'تخمین طول خط برش برای دستگاه لیزر/کاتر و دوخت',
    });
  }

  return items;
}
