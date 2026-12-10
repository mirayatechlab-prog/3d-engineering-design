import { ProductId, ProductParams, ValidationIssue } from '../types/engineering';

function isFinitePositive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

function isFiniteNonNeg(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

export function validateProductParams(
  productId: ProductId,
  p: ProductParams,
  densityKgM3: number
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!isFinitePositive(densityKgM3)) {
    issues.push({
      field: 'customDensityKgM3',
      message: 'Material density must be a positive number (kg/m³).',
      severity: 'error',
    });
  }

  if (!Number.isFinite(p.quantity) || p.quantity < 1 || !Number.isInteger(p.quantity)) {
    issues.push({
      field: 'quantity',
      message: 'Quantity must be a positive whole number (≥ 1).',
      severity: 'error',
    });
  }

  switch (productId) {
    case 'round-u-bolt': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Bar diameter (d) must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.insideWidth)) {
        issues.push({ field: 'insideWidth', message: 'Inside width (W) must be > 0 mm.', severity: 'error' });
      }
      const bendCenterR = p.insideWidth / 2 + p.diameter / 2;
      const crownHeight = p.insideWidth / 2 + p.diameter;
      if (!isFinitePositive(p.overallHeight)) {
        issues.push({ field: 'overallHeight', message: 'Overall height (H) must be > 0 mm.', severity: 'error' });
      } else if (p.overallHeight <= crownHeight + 2) {
        issues.push({
          field: 'overallHeight',
          message: `Overall height (${p.overallHeight} mm) must exceed crown depth (${crownHeight.toFixed(1)} mm) + 2 mm.`,
          severity: 'error',
        });
      }
      const straightLeg = Math.max(0, p.overallHeight - crownHeight);
      if (!isFiniteNonNeg(p.leftThreadLength)) {
        issues.push({ field: 'leftThreadLength', message: 'Left thread length cannot be negative.', severity: 'error' });
      } else if (p.leftThreadLength > straightLeg + 0.01) {
        issues.push({
          field: 'leftThreadLength',
          message: `Left thread (${p.leftThreadLength} mm) exceeds usable straight leg (${straightLeg.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFiniteNonNeg(p.rightThreadLength)) {
        issues.push({ field: 'rightThreadLength', message: 'Right thread length cannot be negative.', severity: 'error' });
      } else if (p.rightThreadLength > straightLeg + 0.01) {
        issues.push({
          field: 'rightThreadLength',
          message: `Right thread (${p.rightThreadLength} mm) exceeds usable straight leg (${straightLeg.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.threadPitch) || p.threadPitch >= p.diameter * 0.6) {
        issues.push({
          field: 'threadPitch',
          message: 'Thread pitch must be > 0 and smaller than 0.6 × bar diameter.',
          severity: 'error',
        });
      }
      if (bendCenterR < p.diameter) {
        issues.push({
          field: 'insideWidth',
          message: 'Tight bend: inside width is smaller than bar diameter (high forming strain).',
          severity: 'warning',
        });
      }
      break;
    }

    case 'square-u-bolt': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Bar diameter (d) must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.insideWidth)) {
        issues.push({ field: 'insideWidth', message: 'Inside width (W) must be > 0 mm.', severity: 'error' });
      }
      if (!isFiniteNonNeg(p.bendRadius)) {
        issues.push({ field: 'bendRadius', message: 'Corner inside bend radius (R) must be ≥ 0 mm.', severity: 'error' });
      } else if (p.bendRadius > p.insideWidth / 2) {
        issues.push({
          field: 'bendRadius',
          message: `Corner radius (${p.bendRadius} mm) cannot exceed half the inside width (${(p.insideWidth / 2).toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      const crownDepth = p.bendRadius + p.diameter;
      if (!isFinitePositive(p.overallHeight) || p.overallHeight <= crownDepth + 2) {
        issues.push({
          field: 'overallHeight',
          message: `Overall height must exceed corner bend + bar diameter (${crownDepth.toFixed(1)} mm) + 2 mm.`,
          severity: 'error',
        });
      }
      const straightLeg = Math.max(0, p.overallHeight - crownDepth);
      if (!isFiniteNonNeg(p.leftThreadLength) || p.leftThreadLength > straightLeg + 0.01) {
        issues.push({
          field: 'leftThreadLength',
          message: `Left thread (${p.leftThreadLength} mm) exceeds usable straight leg (${straightLeg.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFiniteNonNeg(p.rightThreadLength) || p.rightThreadLength > straightLeg + 0.01) {
        issues.push({
          field: 'rightThreadLength',
          message: `Right thread (${p.rightThreadLength} mm) exceeds usable straight leg (${straightLeg.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.threadPitch) || p.threadPitch >= p.diameter * 0.6) {
        issues.push({
          field: 'threadPitch',
          message: 'Thread pitch must be > 0 and < 0.6 × bar diameter.',
          severity: 'error',
        });
      }
      break;
    }

    case 'j-bolt': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Bar diameter (d) must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.hookInsideRadius)) {
        issues.push({ field: 'hookInsideRadius', message: 'Hook inside radius must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.hookOpening)) {
        issues.push({ field: 'hookOpening', message: 'Hook opening must be > 0 mm.', severity: 'error' });
      } else if (p.hookOpening < p.hookInsideRadius * 2 - 0.01) {
        issues.push({
          field: 'hookOpening',
          message: `Hook opening (${p.hookOpening} mm) must be ≥ 2 × hook inside radius (${(p.hookInsideRadius * 2).toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.overallLength)) {
        issues.push({ field: 'overallLength', message: 'Overall length must be > 0 mm.', severity: 'error' });
      }
      const hookHeadDepth = p.hookInsideRadius + p.diameter;
      if (p.overallLength <= hookHeadDepth + 10) {
        issues.push({
          field: 'overallLength',
          message: `Overall length must exceed hook head depth (${hookHeadDepth.toFixed(1)} mm) + 10 mm.`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.straightShankLength)) {
        issues.push({ field: 'straightShankLength', message: 'Straight shank length must be > 0 mm.', severity: 'error' });
      }
      const usableShank = Math.max(0, p.overallLength - hookHeadDepth);
      if (!isFiniteNonNeg(p.threadLength) || p.threadLength > usableShank + 0.01) {
        issues.push({
          field: 'threadLength',
          message: `Thread length (${p.threadLength} mm) exceeds usable straight shank (${usableShank.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.hookReturnLength)) {
        issues.push({ field: 'hookReturnLength', message: 'Hook return length must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.threadPitch) || p.threadPitch >= p.diameter * 0.6) {
        issues.push({ field: 'threadPitch', message: 'Thread pitch must be valid for diameter.', severity: 'error' });
      }
      break;
    }

    case 'l-bolt': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Bar diameter (d) must be > 0 mm.', severity: 'error' });
      }
      if (!Number.isFinite(p.bendAngle) || p.bendAngle < 15 || p.bendAngle > 165) {
        issues.push({ field: 'bendAngle', message: 'Bend angle must be between 15° and 165°.', severity: 'error' });
      }
      if (!isFiniteNonNeg(p.bendRadius) || p.bendRadius < p.diameter * 0.5) {
        issues.push({
          field: 'bendRadius',
          message: `Inside bend radius must be ≥ 0.5 × bar diameter (${(p.diameter * 0.5).toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      const minLeg = (p.bendRadius + p.diameter / 2) * Math.tan(((180 - p.bendAngle) * Math.PI) / 360) + p.diameter / 2 + 2;
      if (!isFinitePositive(p.verticalLegLength) || p.verticalLegLength <= minLeg) {
        issues.push({
          field: 'verticalLegLength',
          message: `Vertical leg (${p.verticalLegLength} mm) is too short for the bend radius/angle (min ${minLeg.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.horizontalLegLength) || p.horizontalLegLength <= minLeg) {
        issues.push({
          field: 'horizontalLegLength',
          message: `Horizontal leg (${p.horizontalLegLength} mm) is too short for the bend radius/angle (min ${minLeg.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      const usableVertical = Math.max(0, p.verticalLegLength - minLeg + 2);
      if (!isFiniteNonNeg(p.threadLength) || p.threadLength > usableVertical + 0.01) {
        issues.push({
          field: 'threadLength',
          message: `Thread length (${p.threadLength} mm) exceeds straight vertical shank (${usableVertical.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.threadPitch) || p.threadPitch >= p.diameter * 0.6) {
        issues.push({ field: 'threadPitch', message: 'Thread pitch must be valid for diameter.', severity: 'error' });
      }
      break;
    }

    case 'pipe-clamp': {
      if (!isFinitePositive(p.pipeOutsideDiameter)) {
        issues.push({ field: 'pipeOutsideDiameter', message: 'Pipe OD must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.clampInsideDiameter)) {
        issues.push({ field: 'clampInsideDiameter', message: 'Clamp ID must be > 0 mm.', severity: 'error' });
      } else if (p.clampInsideDiameter < p.pipeOutsideDiameter) {
        issues.push({
          field: 'clampInsideDiameter',
          message: `Clamp ID (${p.clampInsideDiameter} mm) cannot be smaller than Pipe OD (${p.pipeOutsideDiameter} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.stripWidth)) {
        issues.push({ field: 'stripWidth', message: 'Strip width must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.stripThickness)) {
        issues.push({ field: 'stripThickness', message: 'Strip thickness must be > 0 mm.', severity: 'error' });
      } else if (p.stripThickness > p.clampInsideDiameter * 0.4) {
        issues.push({
          field: 'stripThickness',
          message: 'Strip thickness is disproportionately large for clamp diameter.',
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.mountingHoleDiameter)) {
        issues.push({ field: 'mountingHoleDiameter', message: 'Mounting hole diameter must be > 0 mm.', severity: 'error' });
      } else if (p.mountingHoleDiameter >= p.stripWidth - 1) {
        issues.push({
          field: 'mountingHoleDiameter',
          message: `Mounting hole Ø (${p.mountingHoleDiameter} mm) must be smaller than strip width (${p.stripWidth} mm).`,
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.flangeLength)) {
        issues.push({ field: 'flangeLength', message: 'Flange length must be > 0 mm.', severity: 'error' });
      } else if (p.flangeLength <= p.mountingHoleDiameter + 2) {
        issues.push({
          field: 'flangeLength',
          message: `Flange length (${p.flangeLength} mm) must accommodate hole Ø (${p.mountingHoleDiameter} mm) with edge margin.`,
          severity: 'error',
        });
      }
      const minCenter = p.clampInsideDiameter + 2 * p.stripThickness + p.mountingHoleDiameter + 2;
      const maxCenter = p.clampInsideDiameter + 2 * p.stripThickness + 2 * p.flangeLength - p.mountingHoleDiameter - 2;
      if (!isFinitePositive(p.mountingHoleCenterDist)) {
        issues.push({ field: 'mountingHoleCenterDist', message: 'Hole center distance must be > 0 mm.', severity: 'error' });
      } else if (p.mountingHoleCenterDist < minCenter) {
        issues.push({
          field: 'mountingHoleCenterDist',
          message: `Hole center distance (${p.mountingHoleCenterDist} mm) overlaps clamp saddle (min ${minCenter.toFixed(1)} mm).`,
          severity: 'error',
        });
      } else if (p.mountingHoleCenterDist > maxCenter) {
        issues.push({
          field: 'mountingHoleCenterDist',
          message: `Hole center distance (${p.mountingHoleCenterDist} mm) exceeds flange ends (max ${maxCenter.toFixed(1)} mm).`,
          severity: 'error',
        });
      }
      break;
    }

    case 'eye-bolt': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Shank diameter must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.eyeInsideDiameter)) {
        issues.push({ field: 'eyeInsideDiameter', message: 'Eye ID must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.eyeOutsideDiameter) || p.eyeOutsideDiameter <= p.eyeInsideDiameter + 2) {
        issues.push({
          field: 'eyeOutsideDiameter',
          message: 'Eye OD must be greater than Eye ID + 2 mm.',
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.shankLength)) {
        issues.push({ field: 'shankLength', message: 'Shank length must be > 0 mm.', severity: 'error' });
      }
      if (!isFiniteNonNeg(p.threadLength) || p.threadLength > p.shankLength) {
        issues.push({
          field: 'threadLength',
          message: `Thread length (${p.threadLength} mm) cannot exceed shank length (${p.shankLength} mm).`,
          severity: 'error',
        });
      }
      break;
    }

    case 'threaded-rod': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Diameter must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.overallLength)) {
        issues.push({ field: 'overallLength', message: 'Overall length must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.threadPitch) || p.threadPitch >= p.diameter * 0.6) {
        issues.push({ field: 'threadPitch', message: 'Thread pitch must be valid for diameter.', severity: 'error' });
      }
      break;
    }

    case 'stud-bolt': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Diameter must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.overallLength)) {
        issues.push({ field: 'overallLength', message: 'Overall length must be > 0 mm.', severity: 'error' });
      }
      if (!isFiniteNonNeg(p.threadLengthA) || !isFiniteNonNeg(p.threadLengthB)) {
        issues.push({ field: 'threadLengthA', message: 'Thread lengths cannot be negative.', severity: 'error' });
      } else if (p.threadLengthA + p.threadLengthB > p.overallLength) {
        issues.push({
          field: 'threadLengthA',
          message: `Combined thread lengths (${p.threadLengthA + p.threadLengthB} mm) exceed stud length (${p.overallLength} mm).`,
          severity: 'error',
        });
      }
      break;
    }

    case 'hex-nut': {
      if (!isFinitePositive(p.diameter)) {
        issues.push({ field: 'diameter', message: 'Nominal thread diameter must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.acrossFlats) || p.acrossFlats <= p.diameter + 1) {
        issues.push({
          field: 'acrossFlats',
          message: 'Across flats (AF) must be larger than nominal thread diameter.',
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.nutThickness)) {
        issues.push({ field: 'nutThickness', message: 'Nut thickness must be > 0 mm.', severity: 'error' });
      }
      break;
    }

    case 'flat-washer': {
      if (!isFinitePositive(p.washerInsideDiameter)) {
        issues.push({ field: 'washerInsideDiameter', message: 'Inside diameter must be > 0 mm.', severity: 'error' });
      }
      if (!isFinitePositive(p.washerOutsideDiameter) || p.washerOutsideDiameter <= p.washerInsideDiameter + 1) {
        issues.push({
          field: 'washerOutsideDiameter',
          message: 'Outside diameter must be greater than Inside diameter + 1 mm.',
          severity: 'error',
        });
      }
      if (!isFinitePositive(p.washerThickness)) {
        issues.push({ field: 'washerThickness', message: 'Washer thickness must be > 0 mm.', severity: 'error' });
      }
      break;
    }

    default: {
      // Preview-only templates basic sanity check
      if (!isFinitePositive(p.diameter) && productId !== 'two-hole-clamp' && productId !== 'pipe-hanger') {
        issues.push({ field: 'diameter', message: 'Diameter must be > 0 mm.', severity: 'error' });
      }
      if (productId === 'two-hole-clamp' || productId === 'pipe-hanger') {
        if (!isFinitePositive(p.pipeOutsideDiameter) || !isFinitePositive(p.stripWidth) || !isFinitePositive(p.stripThickness)) {
          issues.push({ field: 'pipeOutsideDiameter', message: 'Clamp dimensions must be > 0 mm.', severity: 'error' });
        }
      }
      break;
    }
  }

  return issues;
}
