import {
  AccessoriesConfig,
  ProductId,
  ProductParams,
  WeightSummary,
} from '../types/engineering';

export function computeDevelopedLengthMm(productId: ProductId, p: ProductParams): number | null {
  switch (productId) {
    case 'round-u-bolt': {
      const rc = p.insideWidth / 2 + p.diameter / 2;
      const straightLeg = Math.max(0, p.overallHeight - (p.insideWidth / 2 + p.diameter));
      return 2 * straightLeg + Math.PI * rc;
    }
    case 'square-u-bolt': {
      const rc = p.bendRadius + p.diameter / 2;
      const straightLeg = Math.max(0, p.overallHeight - (p.bendRadius + p.diameter));
      const flatCrown = Math.max(0, p.insideWidth - 2 * p.bendRadius);
      return 2 * straightLeg + flatCrown + Math.PI * rc;
    }
    case 'j-bolt': {
      const rc = p.hookInsideRadius + p.diameter / 2;
      const straightShank = Math.max(0, p.overallLength - (p.hookInsideRadius + p.diameter));
      const flatBottom = Math.max(0, p.hookOpening - 2 * p.hookInsideRadius);
      return straightShank + Math.PI * rc + flatBottom + p.hookReturnLength;
    }
    case 'l-bolt': {
      const theta = (p.bendAngle * Math.PI) / 180;
      const alpha = Math.PI - theta;
      const rc = p.bendRadius + p.diameter / 2;
      const setback = (p.bendRadius + p.diameter) * Math.tan(alpha / 2);
      const straightV = Math.max(0, p.verticalLegLength - setback);
      const straightH = Math.max(0, p.horizontalLegLength - setback);
      const arc = rc * alpha;
      return straightV + straightH + arc;
    }
    case 'pipe-clamp': {
      const rm = p.clampInsideDiameter / 2 + p.stripThickness / 2;
      const rfCl = p.stripThickness * 1.5; // inner fillet = t, outer fillet = 2t
      const flatFlange = Math.max(0, p.flangeLength - p.stripThickness);
      // 180 deg saddle + two 90 deg fillets + two flat flanges
      return Math.PI * rm + Math.PI * rfCl + 2 * flatFlange;
    }
    case 'eye-bolt': {
      const eyeMeanR = (p.eyeInsideDiameter + p.eyeOutsideDiameter) / 4;
      const eyeCirc = 2 * Math.PI * eyeMeanR;
      return p.shankLength + eyeCirc;
    }
    case 'threaded-rod':
    case 'stud-bolt':
    case 'foundation-bolt':
    case 'sag-rod':
      return p.overallLength;
    case 'square-head-bolt':
      return p.overallLength + p.nutThickness;
    default:
      return null;
  }
}

function estimateAccessoryUnitWeightKg(
  productId: ProductId,
  p: ProductParams,
  accessories: AccessoriesConfig,
  densityKgM3: number
): number {
  if (!accessories.showAssembly) return 0;
  const legCount =
    productId === 'round-u-bolt' || productId === 'square-u-bolt' || productId === 'stud-bolt'
      ? 2
      : productId === 'j-bolt' ||
          productId === 'l-bolt' ||
          productId === 'eye-bolt' ||
          productId === 'threaded-rod' ||
          productId === 'foundation-bolt' ||
          productId === 'square-head-bolt' ||
          productId === 'sag-rod'
        ? 1
        : 0;
  if (legCount === 0) return 0;

  const d = p.diameter;
  // Illustrative proportional dimensions for standard hex nut & flat washer
  const nutAf = d * 1.55;
  const nutH = accessories.nutType === 'Lock Nut' ? d * 1.05 : d * 0.85;
  const hexArea = (Math.sqrt(3) / 2) * nutAf * nutAf;
  const holeArea = (Math.PI * d * d) / 4;
  const nutVolMm3 = Math.max(0, (hexArea - holeArea) * nutH);

  const washerOd = d * 2.05;
  const washerId = d * 1.08;
  const washerT = Math.max(1.5, d * 0.18);
  const washerVolMm3 = Math.max(
    0,
    (Math.PI / 4) * (washerOd * washerOd - washerId * washerId) * washerT
  );

  const totalAccVolMm3 =
    legCount *
    (accessories.nutsPerLeg * nutVolMm3 + accessories.washersPerLeg * washerVolMm3);
  return (totalAccVolMm3 * densityKgM3) / 1e9;
}

export function calculateWeightSummary(
  productId: ProductId,
  p: ProductParams,
  accessories: AccessoriesConfig,
  densityKgM3: number
): WeightSummary {
  const qty = Math.max(1, Math.round(p.quantity || 1));
  const developedLengthMm = computeDevelopedLengthMm(productId, p);

  let crossSectionAreaMm2: number | null = null;
  let unitVolumeMm3 = 0;
  let removedHoleVolumeMm3 = 0;
  let isExactGeometricEstimate = true;

  if (productId === 'pipe-clamp') {
    crossSectionAreaMm2 = p.stripWidth * p.stripThickness;
    const grossVol = (developedLengthMm ?? 0) * crossSectionAreaMm2;
    const holeArea = (Math.PI * p.mountingHoleDiameter * p.mountingHoleDiameter) / 4;
    removedHoleVolumeMm3 = 2 * holeArea * p.stripThickness;
    unitVolumeMm3 = Math.max(0, grossVol - removedHoleVolumeMm3);
  } else if (productId === 'hex-nut') {
    const hexArea = (Math.sqrt(3) / 2) * p.acrossFlats * p.acrossFlats;
    const boreArea = (Math.PI * p.diameter * p.diameter) / 4;
    crossSectionAreaMm2 = Math.max(0, hexArea - boreArea);
    unitVolumeMm3 = crossSectionAreaMm2 * p.nutThickness;
  } else if (productId === 'flat-washer') {
    crossSectionAreaMm2 =
      (Math.PI / 4) *
      Math.max(
        0,
        p.washerOutsideDiameter * p.washerOutsideDiameter -
          p.washerInsideDiameter * p.washerInsideDiameter
      );
    unitVolumeMm3 = crossSectionAreaMm2 * p.washerThickness;
  } else if (productId === 'eye-bolt') {
    const ringBarD = (p.eyeOutsideDiameter - p.eyeInsideDiameter) / 2;
    const eyeMeanR = (p.eyeInsideDiameter + p.eyeOutsideDiameter) / 4;
    const shankArea = (Math.PI * p.diameter * p.diameter) / 4;
    const ringArea = (Math.PI * ringBarD * ringBarD) / 4;
    crossSectionAreaMm2 = shankArea;
    unitVolumeMm3 = shankArea * p.shankLength + ringArea * (2 * Math.PI * eyeMeanR);
  } else if (
    productId === 'two-hole-clamp' ||
    productId === 'pipe-hanger' ||
    productId === 'foundation-bolt' ||
    productId === 'square-head-bolt' ||
    productId === 'sag-rod'
  ) {
    isExactGeometricEstimate = false;
    if (productId === 'two-hole-clamp' || productId === 'pipe-hanger') {
      crossSectionAreaMm2 = p.stripWidth * p.stripThickness;
      const approxLen = Math.PI * (p.clampInsideDiameter / 2 + p.stripThickness / 2) + 2 * (p.flangeLength || 30);
      unitVolumeMm3 = approxLen * crossSectionAreaMm2;
    } else {
      crossSectionAreaMm2 = (Math.PI * p.diameter * p.diameter) / 4;
      unitVolumeMm3 = crossSectionAreaMm2 * (developedLengthMm ?? 200);
    }
  } else {
    crossSectionAreaMm2 = (Math.PI * p.diameter * p.diameter) / 4;
    unitVolumeMm3 = crossSectionAreaMm2 * (developedLengthMm ?? 0);
  }

  const unitWeightKg = (unitVolumeMm3 * densityKgM3) / 1e9;
  const accessoriesUnitWeightKg = estimateAccessoryUnitWeightKg(
    productId,
    p,
    accessories,
    densityKgM3
  );
  const totalProductWeightKg = unitWeightKg * qty;
  const totalWithAccessoriesWeightKg = (unitWeightKg + accessoriesUnitWeightKg) * qty;

  return {
    developedLengthMm,
    crossSectionAreaMm2,
    unitVolumeMm3,
    removedHoleVolumeMm3,
    unitWeightKg,
    accessoriesUnitWeightKg,
    totalProductWeightKg,
    totalWithAccessoriesWeightKg,
    isExactGeometricEstimate,
  };
}
