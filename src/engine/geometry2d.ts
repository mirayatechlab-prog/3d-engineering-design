import { ProductId, ProductParams, View2DType } from '../types/engineering';

export interface Point2D {
  x: number;
  y: number;
}

export interface Line2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Arc2D {
  cx: number;
  cy: number;
  r: number;
  startDeg: number; // standard CCW degrees from +X
  endDeg: number;
}

export interface Circle2D {
  cx: number;
  cy: number;
  r: number;
}

export interface LinearDimension2D {
  kind: 'linear';
  p1: Point2D;
  p2: Point2D;
  /** Signed perpendicular offset from p1->p2 baseline (positive = outward) */
  offset: number;
  orientation: 'horizontal' | 'vertical' | 'aligned';
  text: string;
  subText?: string;
}

export interface RadialDimension2D {
  kind: 'radius' | 'diameter';
  center: Point2D;
  radius: number;
  angleDeg: number;
  text: string;
  leaderLength?: number;
}

export interface AngleDimension2D {
  kind: 'angle';
  vertex: Point2D;
  startDeg: number;
  endDeg: number;
  arcRadius: number;
  text: string;
}

export interface CalloutDimension2D {
  kind: 'callout';
  target: Point2D;
  elbow: Point2D;
  text: string;
}

export type Dimension2D =
  | LinearDimension2D
  | RadialDimension2D
  | AngleDimension2D
  | CalloutDimension2D;

export interface ThreadZone2D {
  pStart: Point2D;
  pEnd: Point2D;
  ux: number; // unit vector along axis
  uy: number;
  nx: number; // unit normal
  ny: number;
  majorRadius: number;
  minorRadius: number;
  pitch: number;
}

export interface ViewGeometry2D {
  view: View2DType;
  label: string;
  outlines: Line2D[];
  outlineArcs: Arc2D[];
  outlineCircles: Circle2D[];
  hiddenLines: Line2D[];
  hiddenCircles: Circle2D[];
  centerlines: Line2D[];
  centerArcs: Arc2D[];
  centerCircles: Circle2D[];
  threads: ThreadZone2D[];
  dimensions: Dimension2D[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  isSchematic: boolean;
}

function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

/**
 * Generates deterministic 2D engineering drawing primitives in mm (+Y up)
 * for the selected product and orthographic/isometric view.
 */
export function buildViewGeometry2D(
  productId: ProductId,
  p: ProductParams,
  view: View2DType
): ViewGeometry2D {
  const outlines: Line2D[] = [];
  const outlineArcs: Arc2D[] = [];
  const outlineCircles: Circle2D[] = [];
  const hiddenLines: Line2D[] = [];
  const hiddenCircles: Circle2D[] = [];
  const centerlines: Line2D[] = [];
  const centerArcs: Arc2D[] = [];
  const centerCircles: Circle2D[] = [];
  const threads: ThreadZone2D[] = [];
  const dimensions: Dimension2D[] = [];
  let isSchematic = false;

  const pushRect = (x: number, y: number, w: number, h: number) => {
    outlines.push(
      { x1: x, y1: y, x2: x + w, y2: y },
      { x1: x + w, y1: y, x2: x + w, y2: y + h },
      { x1: x + w, y1: y + h, x2: x, y2: y + h },
      { x1: x, y1: y + h, x2: x, y2: y }
    );
  };

  if (productId === 'round-u-bolt') {
    const d = p.diameter;
    const W = p.insideWidth;
    const H = p.overallHeight;
    const R_in = W / 2;
    const R_cl = R_in + d / 2;
    const R_out = R_in + d;
    const C = W + d; // centerline spacing
    const O = W + 2 * d; // outside width
    const yArc = H - R_out; // center Y of semicircle (bottom leg tips at y=0)
    const cy = yArc;

    if (view === 'front') {
      // Semicircular crown (top)
      outlineArcs.push({ cx: 0, cy, r: R_out, startDeg: 0, endDeg: 180 });
      outlineArcs.push({ cx: 0, cy, r: R_in, startDeg: 0, endDeg: 180 });
      centerArcs.push({ cx: 0, cy, r: R_cl, startDeg: 0, endDeg: 180 });

      // Left leg
      outlines.push({ x1: -R_out, y1: cy, x2: -R_out, y2: 0 });
      outlines.push({ x1: -R_in, y1: cy, x2: -R_in, y2: 0 });
      outlines.push({ x1: -R_out, y1: 0, x2: -R_in, y2: 0 });
      centerlines.push({ x1: -R_cl, y1: cy + 6, x2: -R_cl, y2: -8 });

      // Right leg
      outlines.push({ x1: R_in, y1: cy, x2: R_in, y2: 0 });
      outlines.push({ x1: R_out, y1: cy, x2: R_out, y2: 0 });
      outlines.push({ x1: R_in, y1: 0, x2: R_out, y2: 0 });
      centerlines.push({ x1: R_cl, y1: cy + 6, x2: R_cl, y2: -8 });

      // Vertical symmetry axis
      centerlines.push({ x1: 0, y1: -6, x2: 0, y2: H + 8 });

      // Threads at bottom ends (from y=0 upward)
      const minorR = Math.max(d * 0.36, d / 2 - 0.65 * p.threadPitch);
      if (p.leftThreadLength > 0) {
        threads.push({
          pStart: { x: -R_cl, y: 0 },
          pEnd: { x: -R_cl, y: p.leftThreadLength },
          ux: 0,
          uy: 1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }
      if (p.rightThreadLength > 0) {
        threads.push({
          pStart: { x: R_cl, y: 0 },
          pEnd: { x: R_cl, y: p.rightThreadLength },
          ux: 0,
          uy: 1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }

      // Non-overlapping clean dimensions
      const dimStep = Math.max(16, O * 0.16);
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -R_in, y: 12 },
          p2: { x: R_in, y: 12 },
          offset: -dimStep - 12,
          orientation: 'horizontal',
          text: `${W.toFixed(1)} (ID)`,
        },
        {
          kind: 'linear',
          p1: { x: -R_cl, y: 0 },
          p2: { x: R_cl, y: 0 },
          offset: -dimStep * 1.9,
          orientation: 'horizontal',
          text: `${C.toFixed(1)} (C/C)`,
        },
        {
          kind: 'linear',
          p1: { x: R_out, y: 0 },
          p2: { x: R_out, y: H },
          offset: dimStep * 1.5,
          orientation: 'vertical',
          text: `H ${H.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: R_out, y: 0 },
          p2: { x: R_out, y: p.rightThreadLength },
          offset: dimStep * 0.75,
          orientation: 'vertical',
          text: `T2 ${p.rightThreadLength.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: -R_out, y: 0 },
          p2: { x: -R_out, y: p.leftThreadLength },
          offset: -dimStep * 0.85,
          orientation: 'vertical',
          text: `T1 ${p.leftThreadLength.toFixed(1)}`,
        },
        {
          kind: 'radius',
          center: { x: 0, y: cy },
          radius: R_in,
          angleDeg: 135,
          text: `R${R_in.toFixed(1)}`,
          leaderLength: Math.max(14, d * 1.2),
        },
        {
          kind: 'linear',
          p1: { x: -R_out, y: Math.min(cy * 0.55, H * 0.45) },
          p2: { x: -R_in, y: Math.min(cy * 0.55, H * 0.45) },
          offset: 0,
          orientation: 'horizontal',
          text: `Ø${d.toFixed(1)}`,
        }
      );
      if (p.rightThreadLength > 0) {
        dimensions.push({
          kind: 'callout',
          target: { x: R_out, y: Math.min(p.rightThreadLength * 0.5, cy * 0.6) },
          elbow: { x: R_out + dimStep * 0.9, y: Math.max(p.rightThreadLength + 12, cy * 0.55) },
          text: `M${d.toFixed(0)} × ${p.threadPitch}`,
        });
      }
    } else if (view === 'top') {
      // Looking down from +Y: two circles at (-R_cl, 0) and (R_cl, 0), connected by horizontal crown envelope
      outlineArcs.push({ cx: -R_cl, cy: 0, r: d / 2, startDeg: 90, endDeg: 270 });
      outlineArcs.push({ cx: R_cl, cy: 0, r: d / 2, startDeg: -90, endDeg: 90 });
      outlines.push({ x1: -R_cl, y1: d / 2, x2: R_cl, y2: d / 2 });
      outlines.push({ x1: -R_cl, y1: -d / 2, x2: R_cl, y2: -d / 2 });
      outlineCircles.push({ cx: -R_cl, cy: 0, r: d / 2 });
      outlineCircles.push({ cx: R_cl, cy: 0, r: d / 2 });
      centerlines.push({ x1: -R_out - 6, y1: 0, x2: R_out + 6, y2: 0 });
      centerlines.push({ x1: -R_cl, y1: -d, x2: -R_cl, y2: d });
      centerlines.push({ x1: R_cl, y1: -d, x2: R_cl, y2: d });
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -R_out, y: 0 },
          p2: { x: R_out, y: 0 },
          offset: d + 14,
          orientation: 'horizontal',
          text: `OD ${O.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: -R_cl, y: 0 },
          p2: { x: R_cl, y: 0 },
          offset: -(d + 14),
          orientation: 'horizontal',
          text: `C/C ${C.toFixed(1)}`,
        }
      );
    } else if (view === 'side') {
      // Right side profile: straight bar of thickness d and height H
      pushRect(-d / 2, 0, d, H);
      hiddenLines.push({ x1: -d / 2, y1: cy, x2: d / 2, y2: cy });
      centerlines.push({ x1: 0, y1: -8, x2: 0, y2: H + 8 });
      const minorR = Math.max(d * 0.36, d / 2 - 0.65 * p.threadPitch);
      if (p.rightThreadLength > 0) {
        threads.push({
          pStart: { x: 0, y: 0 },
          pEnd: { x: 0, y: p.rightThreadLength },
          ux: 0,
          uy: 1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: d / 2, y: 0 },
          p2: { x: d / 2, y: H },
          offset: 18,
          orientation: 'vertical',
          text: `H ${H.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: -d / 2, y: 0 },
          p2: { x: d / 2, y: 0 },
          offset: -14,
          orientation: 'horizontal',
          text: `Ø${d.toFixed(1)}`,
        }
      );
    }
  } else if (productId === 'square-u-bolt') {
    const d = p.diameter;
    const W = p.insideWidth;
    const H = p.overallHeight;
    const R_in = p.bendRadius;
    const R_cl = R_in + d / 2;
    const R_out = R_in + d;
    const halfIn = W / 2;
    const halfCl = halfIn + d / 2;
    const halfOut = halfIn + d;
    const yCorner = H - R_out; // Y of corner arc centers
    const xFlat = halfIn - R_in; // X of inner corner arc centers

    if (view === 'front') {
      // Top horizontal crown
      outlines.push({ x1: -xFlat, y1: H, x2: xFlat, y2: H });
      outlines.push({ x1: -xFlat, y1: H - d, x2: xFlat, y2: H - d });
      centerlines.push({ x1: -xFlat, y1: H - d / 2, x2: xFlat, y2: H - d / 2 });

      // Left & right rounded 90-deg corners
      outlineArcs.push({ cx: -xFlat, cy: yCorner, r: R_out, startDeg: 90, endDeg: 180 });
      if (R_in > 0) {
        outlineArcs.push({ cx: -xFlat, cy: yCorner, r: R_in, startDeg: 90, endDeg: 180 });
      }
      centerArcs.push({ cx: -xFlat, cy: yCorner, r: R_cl, startDeg: 90, endDeg: 180 });

      outlineArcs.push({ cx: xFlat, cy: yCorner, r: R_out, startDeg: 0, endDeg: 90 });
      if (R_in > 0) {
        outlineArcs.push({ cx: xFlat, cy: yCorner, r: R_in, startDeg: 0, endDeg: 90 });
      }
      centerArcs.push({ cx: xFlat, cy: yCorner, r: R_cl, startDeg: 0, endDeg: 90 });

      // Vertical legs
      outlines.push({ x1: -halfOut, y1: yCorner, x2: -halfOut, y2: 0 });
      outlines.push({ x1: -halfIn, y1: yCorner, x2: -halfIn, y2: 0 });
      outlines.push({ x1: -halfOut, y1: 0, x2: -halfIn, y2: 0 });
      centerlines.push({ x1: -halfCl, y1: yCorner, x2: -halfCl, y2: -8 });

      outlines.push({ x1: halfIn, y1: yCorner, x2: halfIn, y2: 0 });
      outlines.push({ x1: halfOut, y1: yCorner, x2: halfOut, y2: 0 });
      outlines.push({ x1: halfIn, y1: 0, x2: halfOut, y2: 0 });
      centerlines.push({ x1: halfCl, y1: yCorner, x2: halfCl, y2: -8 });
      centerlines.push({ x1: 0, y1: -6, x2: 0, y2: H + 8 });

      const minorR = Math.max(d * 0.36, d / 2 - 0.65 * p.threadPitch);
      if (p.leftThreadLength > 0) {
        threads.push({
          pStart: { x: -halfCl, y: 0 },
          pEnd: { x: -halfCl, y: p.leftThreadLength },
          ux: 0,
          uy: 1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }
      if (p.rightThreadLength > 0) {
        threads.push({
          pStart: { x: halfCl, y: 0 },
          pEnd: { x: halfCl, y: p.rightThreadLength },
          ux: 0,
          uy: 1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }

      const dimStep = Math.max(16, halfOut * 0.3);
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -halfIn, y: 12 },
          p2: { x: halfIn, y: 12 },
          offset: -dimStep - 12,
          orientation: 'horizontal',
          text: `${W.toFixed(1)} (ID)`,
        },
        {
          kind: 'linear',
          p1: { x: -halfCl, y: 0 },
          p2: { x: halfCl, y: 0 },
          offset: -dimStep * 1.9,
          orientation: 'horizontal',
          text: `${(W + d).toFixed(1)} (C/C)`,
        },
        {
          kind: 'linear',
          p1: { x: halfOut, y: 0 },
          p2: { x: halfOut, y: H },
          offset: dimStep * 1.5,
          orientation: 'vertical',
          text: `H ${H.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: halfOut, y: 0 },
          p2: { x: halfOut, y: p.rightThreadLength },
          offset: dimStep * 0.75,
          orientation: 'vertical',
          text: `T2 ${p.rightThreadLength.toFixed(1)}`,
        },
        {
          kind: 'radius',
          center: { x: -xFlat, y: yCorner },
          radius: R_out,
          angleDeg: 135,
          text: `R${R_in.toFixed(1)} IN`,
          leaderLength: Math.max(14, d * 1.3),
        }
      );
      if (p.rightThreadLength > 0) {
        dimensions.push({
          kind: 'callout',
          target: { x: halfOut, y: Math.min(p.rightThreadLength * 0.5, yCorner * 0.6) },
          elbow: { x: halfOut + dimStep * 0.9, y: Math.max(p.rightThreadLength + 12, yCorner * 0.55) },
          text: `M${d.toFixed(0)} × ${p.threadPitch}`,
        });
      }
    } else if (view === 'top') {
      pushRect(-halfOut, -d / 2, W + 2 * d, d);
      outlineCircles.push({ cx: -halfCl, cy: 0, r: d / 2 });
      outlineCircles.push({ cx: halfCl, cy: 0, r: d / 2 });
      centerlines.push({ x1: -halfOut - 6, y1: 0, x2: halfOut + 6, y2: 0 });
      dimensions.push({
        kind: 'linear',
        p1: { x: -halfOut, y: 0 },
        p2: { x: halfOut, y: 0 },
        offset: d + 14,
        orientation: 'horizontal',
        text: `OD ${(W + 2 * d).toFixed(1)}`,
      });
    } else if (view === 'side') {
      pushRect(-d / 2, 0, d, H);
      hiddenLines.push({ x1: -d / 2, y1: H - d, x2: d / 2, y2: H - d });
      centerlines.push({ x1: 0, y1: -8, x2: 0, y2: H + 8 });
      dimensions.push({
        kind: 'linear',
        p1: { x: d / 2, y: 0 },
        p2: { x: d / 2, y: H },
        offset: 18,
        orientation: 'vertical',
        text: `H ${H.toFixed(1)}`,
      });
    }
  } else if (productId === 'j-bolt') {
    // J-Bolt: threaded top end at y = L, hook at bottom (y = 0)
    // Centerline of shank along x = 0, hook bends to the right (+x)
    const d = p.diameter;
    const L = p.overallLength;
    const Rh = p.hookInsideRadius;
    const Rc = Rh + d / 2;
    const Rout = Rh + d;
    const G = Math.max(2 * Rh, p.hookOpening);
    const Lflat = G - 2 * Rh;
    const Lret = p.hookReturnLength;
    const cy = Rout; // bottom outer point is at y = 0

    if (view === 'front') {
      // Straight vertical shank (from y = cy to y = L)
      outlines.push({ x1: -d / 2, y1: cy, x2: -d / 2, y2: L });
      outlines.push({ x1: d / 2, y1: cy, x2: d / 2, y2: L });
      outlines.push({ x1: -d / 2, y1: L, x2: d / 2, y2: L });
      centerlines.push({ x1: 0, y1: L + 10, x2: 0, y2: cy - 6 });

      // Left quarter arc (180 -> 270 deg) centered at (Rc, cy)
      const cxLeft = d / 2 + Rh;
      outlineArcs.push({ cx: cxLeft, cy, r: Rout, startDeg: 180, endDeg: 270 });
      outlineArcs.push({ cx: cxLeft, cy, r: Rh, startDeg: 180, endDeg: 270 });
      centerArcs.push({ cx: cxLeft, cy, r: Rc, startDeg: 180, endDeg: 270 });

      // Flat bottom segment if hookOpening > 2 * hookInsideRadius
      if (Lflat > 0.01) {
        outlines.push({ x1: cxLeft, y1: 0, x2: cxLeft + Lflat, y2: 0 });
        outlines.push({ x1: cxLeft, y1: d, x2: cxLeft + Lflat, y2: d });
        centerlines.push({ x1: cxLeft, y1: d / 2, x2: cxLeft + Lflat, y2: d / 2 });
      }

      // Right quarter arc (270 -> 360 deg) centered at (cxLeft + Lflat, cy)
      const cxRight = cxLeft + Lflat;
      outlineArcs.push({ cx: cxRight, cy, r: Rout, startDeg: 270, endDeg: 360 });
      outlineArcs.push({ cx: cxRight, cy, r: Rh, startDeg: 270, endDeg: 360 });
      centerArcs.push({ cx: cxRight, cy, r: Rc, startDeg: 270, endDeg: 360 });

      // Return leg going up from cy to cy + Lret
      const xRetIn = cxRight + Rh;
      const xRetOut = cxRight + Rout;
      outlines.push({ x1: xRetIn, y1: cy, x2: xRetIn, y2: cy + Lret });
      outlines.push({ x1: xRetOut, y1: cy, x2: xRetOut, y2: cy + Lret });
      outlines.push({ x1: xRetIn, y1: cy + Lret, x2: xRetOut, y2: cy + Lret });
      centerlines.push({ x1: cxRight + Rc, y1: cy - 4, x2: cxRight + Rc, y2: cy + Lret + 8 });

      // Thread at top of shank (from y = L downward)
      const minorR = Math.max(d * 0.36, d / 2 - 0.65 * p.threadPitch);
      if (p.threadLength > 0) {
        threads.push({
          pStart: { x: 0, y: L },
          pEnd: { x: 0, y: L - p.threadLength },
          ux: 0,
          uy: -1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }

      const off = Math.max(24, Rout * 0.45);
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -d / 2, y: 0 },
          p2: { x: -d / 2, y: L },
          offset: -off,
          orientation: 'vertical',
          text: `L ${L.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: d / 2, y: L - p.threadLength },
          p2: { x: d / 2, y: L },
          offset: off * 0.75,
          orientation: 'vertical',
          text: `T ${p.threadLength.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: d / 2, y: cy },
          p2: { x: xRetIn, y: cy },
          offset: -(cy + off * 0.7),
          orientation: 'horizontal',
          text: `G ${G.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: xRetOut, y: cy },
          p2: { x: xRetOut, y: cy + Lret },
          offset: off * 0.7,
          orientation: 'vertical',
          text: `RET ${Lret.toFixed(1)}`,
        },
        {
          kind: 'radius',
          center: { x: cxLeft, y: cy },
          radius: Rh,
          angleDeg: 225,
          text: `R${Rh.toFixed(1)}`,
          leaderLength: Math.max(16, d),
        },
        {
          kind: 'linear',
          p1: { x: -d / 2, y: L * 0.55 },
          p2: { x: d / 2, y: L * 0.55 },
          offset: 0,
          orientation: 'horizontal',
          text: `Ø${d.toFixed(1)}`,
        }
      );
      if (p.threadLength > 0) {
        dimensions.push({
          kind: 'callout',
          target: { x: d / 2, y: L - p.threadLength * 0.35 },
          elbow: { x: d / 2 + off * 0.95, y: L + 10 },
          text: `M${d.toFixed(0)} × ${p.threadPitch}`,
        });
      }
    } else if (view === 'top') {
      const xRetOut = d / 2 + G + d;
      outlineCircles.push({ cx: 0, cy: 0, r: d / 2 });
      outlines.push({ x1: 0, y1: d / 2, x2: xRetOut - d / 2, y2: d / 2 });
      outlines.push({ x1: 0, y1: -d / 2, x2: xRetOut - d / 2, y2: -d / 2 });
      outlineArcs.push({ cx: xRetOut - d / 2, cy: 0, r: d / 2, startDeg: -90, endDeg: 90 });
      centerlines.push({ x1: -d, y1: 0, x2: xRetOut + d, y2: 0 });
      dimensions.push({
        kind: 'linear',
        p1: { x: -d / 2, y: 0 },
        p2: { x: xRetOut, y: 0 },
        offset: d + 14,
        orientation: 'horizontal',
        text: `W ${(G + 2 * d).toFixed(1)}`,
      });
    } else if (view === 'side') {
      pushRect(-d / 2, 0, d, L);
      hiddenLines.push({ x1: -d / 2, y1: cy + Lret, x2: d / 2, y2: cy + Lret });
      centerlines.push({ x1: 0, y1: -8, x2: 0, y2: L + 8 });
      dimensions.push({
        kind: 'linear',
        p1: { x: d / 2, y: 0 },
        p2: { x: d / 2, y: L },
        offset: 18,
        orientation: 'vertical',
        text: `L ${L.toFixed(1)}`,
      });
    }
  } else if (productId === 'l-bolt') {
    const d = p.diameter;
    const Lv = p.verticalLegLength;
    const Lh = p.horizontalLegLength;
    const thetaDeg = p.bendAngle;
    const theta = degToRad(thetaDeg);
    const alpha = Math.PI - theta; // turn angle
    const R_in = p.bendRadius;
    const R_cl = R_in + d / 2;
    const R_out = R_in + d;

    // Place vertical centerline along x = 0, tangent point at y_tan_v, going up to y_top
    // Centerline intersection V is at (0, 0).
    // Vertical leg goes UP along +Y by Lv_cl = Lv - (d/2)*tan(alpha/2)
    // Second leg goes along angle (90 - theta) from +Y, i.e., direction (sin(theta), -cos(theta))!
    // Wait: for theta = 90 deg -> direction is (1, 0) (+X)!
    const tanHalf = Math.tan(alpha / 2);
    const setback = R_cl * tanHalf;
    const outerOffset = (d / 2) * tanHalf;
    const Lv_cl = Lv - outerOffset;
    const Lh_cl = Lh - outerOffset;

    // Direction of second leg from V(0,0):
    const ux2 = Math.sin(theta);
    const uy2 = -Math.cos(theta);
    // Outward normal (to the outside of the bend, away from bend center)
    // Vertical leg outward is (-1, 0), inner is (+1, 0).
    // Second leg inner normal is (+cos(theta), +sin(theta)), outer normal is (-cos(theta), -sin(theta))?
    // Check theta = 90°: ux2 = 1, uy2 = 0. Inner (+Y) = (0, 1), Outer (-Y) = (0, -1). Correct!
    const inNx2 = Math.cos(theta);
    const inNy2 = Math.sin(theta);

    // Bend arc center C: located at (R_cl, setback)
    const cx = R_cl;
    const cy = setback;

    // Tangent point on vertical leg: (0, setback)
    // Tangent point on second leg: (setback * ux2, setback * uy2)
    // Arc angle from C to T1(0, setback): 180 deg!
    // Arc angle from C to T2: T2 - C
    const t2x = setback * ux2;
    const t2y = setback * uy2;
    const ang1 = 180;
    let ang2 = (Math.atan2(t2y - cy, t2x - cx) * 180) / Math.PI;
    // Sweep is CCW from ang1 (180) to ang2 (e.g., 270 for 90 deg)
    if (ang2 < ang1) ang2 += 360;

    if (view === 'front') {
      // Vertical leg straight lines
      outlines.push({ x1: -d / 2, y1: setback, x2: -d / 2, y2: Lv_cl });
      outlines.push({ x1: d / 2, y1: setback, x2: d / 2, y2: Lv_cl });
      outlines.push({ x1: -d / 2, y1: Lv_cl, x2: d / 2, y2: Lv_cl });
      centerlines.push({ x1: 0, y1: setback, x2: 0, y2: Lv_cl + 10 });

      // Bend arcs
      outlineArcs.push({ cx, cy, r: R_out, startDeg: ang1, endDeg: ang2 });
      outlineArcs.push({ cx, cy, r: R_in, startDeg: ang1, endDeg: ang2 });
      centerArcs.push({ cx, cy, r: R_cl, startDeg: ang1, endDeg: ang2 });

      // Second leg straight lines
      const end2x = Lh_cl * ux2;
      const end2y = Lh_cl * uy2;
      outlines.push({
        x1: t2x + (d / 2) * inNx2,
        y1: t2y + (d / 2) * inNy2,
        x2: end2x + (d / 2) * inNx2,
        y2: end2y + (d / 2) * inNy2,
      });
      outlines.push({
        x1: t2x - (d / 2) * inNx2,
        y1: t2y - (d / 2) * inNy2,
        x2: end2x - (d / 2) * inNx2,
        y2: end2y - (d / 2) * inNy2,
      });
      outlines.push({
        x1: end2x - (d / 2) * inNx2,
        y1: end2y - (d / 2) * inNy2,
        x2: end2x + (d / 2) * inNx2,
        y2: end2y + (d / 2) * inNy2,
      });
      centerlines.push({
        x1: t2x,
        y1: t2y,
        x2: end2x + 10 * ux2,
        y2: end2y + 10 * uy2,
      });

      // Thread at top of vertical leg
      const minorR = Math.max(d * 0.36, d / 2 - 0.65 * p.threadPitch);
      if (p.threadLength > 0) {
        threads.push({
          pStart: { x: 0, y: Lv_cl },
          pEnd: { x: 0, y: Lv_cl - p.threadLength },
          ux: 0,
          uy: -1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }

      const apexX = -outerOffset * 0 - (d / 2);
      const apexY = -outerOffset;
      const off = Math.max(24, Lh * 0.25);
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -d / 2, y: apexY },
          p2: { x: -d / 2, y: Lv_cl },
          offset: -off,
          orientation: 'vertical',
          text: `LV ${Lv.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: d / 2, y: Lv_cl - p.threadLength },
          p2: { x: d / 2, y: Lv_cl },
          offset: off * 0.8,
          orientation: 'vertical',
          text: `T ${p.threadLength.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: apexX, y: apexY },
          p2: { x: end2x - (d / 2) * inNx2, y: end2y - (d / 2) * inNy2 },
          offset: off * 0.9,
          orientation: 'aligned',
          text: `LH ${Lh.toFixed(1)}`,
        },
        {
          kind: 'radius',
          center: { x: cx, y: cy },
          radius: R_in,
          angleDeg: (ang1 + ang2) / 2,
          text: `R${R_in.toFixed(1)}`,
          leaderLength: Math.max(16, d),
        },
        {
          kind: 'angle',
          vertex: { x: 0, y: 0 },
          startDeg: Math.round(((Math.atan2(uy2, ux2) * 180) / Math.PI + 360) % 360),
          endDeg: 90,
          arcRadius: Math.max(28, R_out + 12),
          text: `${thetaDeg.toFixed(0)}°`,
        }
      );
      if (p.threadLength > 0) {
        dimensions.push({
          kind: 'callout',
          target: { x: d / 2, y: Lv_cl - p.threadLength * 0.35 },
          elbow: { x: d / 2 + off * 0.95, y: Lv_cl + 10 },
          text: `M${d.toFixed(0)} × ${p.threadPitch}`,
        });
      }
    } else if (view === 'top') {
      const projX = Math.max(d / 2, Lh_cl * ux2 + (d / 2) * Math.abs(inNx2));
      outlineCircles.push({ cx: 0, cy: 0, r: d / 2 });
      outlines.push({ x1: 0, y1: d / 2, x2: projX - d / 2, y2: d / 2 });
      outlines.push({ x1: 0, y1: -d / 2, x2: projX - d / 2, y2: -d / 2 });
      outlineArcs.push({ cx: projX - d / 2, cy: 0, r: d / 2, startDeg: -90, endDeg: 90 });
      centerlines.push({ x1: -d, y1: 0, x2: projX + d, y2: 0 });
      dimensions.push({
        kind: 'linear',
        p1: { x: -d / 2, y: 0 },
        p2: { x: projX, y: 0 },
        offset: d + 14,
        orientation: 'horizontal',
        text: `PROJ ${projX.toFixed(1)}`,
      });
    } else if (view === 'side') {
      pushRect(-d / 2, -d / 2, d, Lv);
      centerlines.push({ x1: 0, y1: -d - 4, x2: 0, y2: Lv + 4 });
      dimensions.push({
        kind: 'linear',
        p1: { x: d / 2, y: -d / 2 },
        p2: { x: d / 2, y: Lv - d / 2 },
        offset: 18,
        orientation: 'vertical',
        text: `LV ${Lv.toFixed(1)}`,
      });
    }
  } else if (productId === 'pipe-clamp') {
    const id = p.clampInsideDiameter;
    const t = p.stripThickness;
    const W = p.stripWidth;
    const Lf = p.flangeLength;
    const dh = p.mountingHoleDiameter;
    const ch = p.mountingHoleCenterDist;
    const Rin = id / 2;
    const Rm = Rin + t / 2;
    const Rout = Rin + t;
    const RfCl = 1.5 * t; // inner fillet = t, outer = 2t
    const cy = t / 2 + RfCl; // saddle center Y (flange bottom sits at y = 0)
    const xFlangeStart = Rm + RfCl; // tangent transition to flat flange
    const xTip = Rin + t + Lf;

    if (view === 'front') {
      // Saddle 180 deg arc
      outlineArcs.push({ cx: 0, cy, r: Rout, startDeg: 0, endDeg: 180 });
      outlineArcs.push({ cx: 0, cy, r: Rin, startDeg: 0, endDeg: 180 });
      centerArcs.push({ cx: 0, cy, r: Rm, startDeg: 0, endDeg: 180 });

      // Right fillet (180 -> 270 deg)
      outlineArcs.push({ cx: xFlangeStart, cy, r: 2 * t, startDeg: 180, endDeg: 270 });
      outlineArcs.push({ cx: xFlangeStart, cy, r: t, startDeg: 180, endDeg: 270 });
      centerArcs.push({ cx: xFlangeStart, cy, r: RfCl, startDeg: 180, endDeg: 270 });

      // Left fillet (270 -> 360 deg)
      outlineArcs.push({ cx: -xFlangeStart, cy, r: 2 * t, startDeg: 270, endDeg: 360 });
      outlineArcs.push({ cx: -xFlangeStart, cy, r: t, startDeg: 270, endDeg: 360 });
      centerArcs.push({ cx: -xFlangeStart, cy, r: RfCl, startDeg: 270, endDeg: 360 });

      // Right flange
      outlines.push({ x1: xFlangeStart, y1: 0, x2: xTip, y2: 0 });
      outlines.push({ x1: xFlangeStart, y1: t, x2: xTip, y2: t });
      outlines.push({ x1: xTip, y1: 0, x2: xTip, y2: t });

      // Left flange
      outlines.push({ x1: -xTip, y1: 0, x2: -xFlangeStart, y2: 0 });
      outlines.push({ x1: -xTip, y1: t, x2: -xFlangeStart, y2: t });
      outlines.push({ x1: -xTip, y1: 0, x2: -xTip, y2: t });

      // Hidden lines for mounting holes
      for (const sx of [-1, 1]) {
        const hx = sx * (ch / 2);
        hiddenLines.push({ x1: hx - dh / 2, y1: 0, x2: hx - dh / 2, y2: t });
        hiddenLines.push({ x1: hx + dh / 2, y1: 0, x2: hx + dh / 2, y2: t });
        centerlines.push({ x1: hx, y1: -5, x2: hx, y2: t + 6 });
      }
      // Pipe OD reference dashed circle
      hiddenCircles.push({ cx: 0, cy, r: p.pipeOutsideDiameter / 2 });
      centerlines.push({ x1: 0, y1: -8, x2: 0, y2: cy + Rout + 8 });
      centerlines.push({ x1: -xTip - 6, y1: cy, x2: xTip + 6, y2: cy });

      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -ch / 2, y: 0 },
          p2: { x: ch / 2, y: 0 },
          offset: -18,
          orientation: 'horizontal',
          text: `C/C ${ch.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: -xTip, y: 0 },
          p2: { x: xTip, y: 0 },
          offset: -34,
          orientation: 'horizontal',
          text: `OL ${(2 * xTip).toFixed(1)}`,
        },
        {
          kind: 'diameter',
          center: { x: 0, cy } as unknown as Point2D & { y: number },
          radius: Rin,
          angleDeg: 45,
          text: `ID Ø${id.toFixed(1)}`,
          leaderLength: 16,
        } as RadialDimension2D,
        {
          kind: 'linear',
          p1: { x: xTip, y: 0 },
          p2: { x: xTip, y: cy + Rout },
          offset: 18,
          orientation: 'vertical',
          text: `H ${(cy + Rout).toFixed(1)}`,
        }
      );
      // Fix center property on diameter dimension cleanly
      (dimensions[2] as RadialDimension2D).center = { x: 0, y: cy };
    } else if (view === 'top') {
      // Top plan view: overall rectangle (-xTip..xTip, -W/2..W/2), saddle lines, and 2 actual holes
      pushRect(-xTip, -W / 2, 2 * xTip, W);
      outlines.push({ x1: -Rout, y1: -W / 2, x2: -Rout, y2: W / 2 });
      outlines.push({ x1: Rout, y1: -W / 2, x2: Rout, y2: W / 2 });
      hiddenLines.push({ x1: -Rin, y1: -W / 2, x2: -Rin, y2: W / 2 });
      hiddenLines.push({ x1: Rin, y1: -W / 2, x2: Rin, y2: W / 2 });

      outlineCircles.push({ cx: -ch / 2, cy: 0, r: dh / 2 });
      outlineCircles.push({ cx: ch / 2, cy: 0, r: dh / 2 });
      centerlines.push({ x1: -xTip - 6, y1: 0, x2: xTip + 6, y2: 0 });
      centerlines.push({ x1: -ch / 2, y1: -W / 2 - 4, x2: -ch / 2, y2: W / 2 + 4 });
      centerlines.push({ x1: ch / 2, y1: -W / 2 - 4, x2: ch / 2, y2: W / 2 + 4 });

      dimensions.push(
        {
          kind: 'linear',
          p1: { x: xTip, y: -W / 2 },
          p2: { x: xTip, y: W / 2 },
          offset: 18,
          orientation: 'vertical',
          text: `W ${W.toFixed(1)}`,
        },
        {
          kind: 'diameter',
          center: { x: ch / 2, y: 0 },
          radius: dh / 2,
          angleDeg: 45,
          text: `2×Ø${dh.toFixed(1)} THRU`,
          leaderLength: 14,
        }
      );
    } else if (view === 'side') {
      const H = cy + Rout;
      pushRect(-W / 2, 0, W, H);
      outlines.push({ x1: -W / 2, y1: t, x2: W / 2, y2: t });
      hiddenLines.push({ x1: -W / 2, y1: cy + Rin, x2: W / 2, y2: cy + Rin });
      hiddenLines.push({ x1: -dh / 2, y1: 0, x2: -dh / 2, y2: t });
      hiddenLines.push({ x1: dh / 2, y1: 0, x2: dh / 2, y2: t });
      centerlines.push({ x1: 0, y1: -6, x2: 0, y2: H + 6 });
      dimensions.push({
        kind: 'linear',
        p1: { x: -W / 2, y: 0 },
        p2: { x: W / 2, y: 0 },
        offset: -16,
        orientation: 'horizontal',
        text: `W ${W.toFixed(1)}`,
      });
    }
  } else if (productId === 'eye-bolt') {
    const d = p.diameter;
    const eyeID = p.eyeInsideDiameter;
    const eyeOD = p.eyeOutsideDiameter;
    const eyeR_in = eyeID / 2;
    const eyeR_out = eyeOD / 2;
    const eyeCy = p.shankLength + eyeR_out;

    if (view === 'front') {
      outlineCircles.push({ cx: 0, cy: eyeCy, r: eyeR_out });
      outlineCircles.push({ cx: 0, cy: eyeCy, r: eyeR_in });
      centerCircles.push({ cx: 0, cy: eyeCy, r: (eyeR_in + eyeR_out) / 2 });
      pushRect(-d / 2, 0, d, p.shankLength + (eyeR_out - eyeR_in) * 0.25);
      centerlines.push({ x1: 0, y1: -8, x2: 0, y2: eyeCy + eyeR_out + 8 });
      centerlines.push({ x1: -eyeR_out - 6, y1: eyeCy, x2: eyeR_out + 6, y2: eyeCy });

      const minorR = Math.max(d * 0.36, d / 2 - 0.65 * p.threadPitch);
      if (p.threadLength > 0) {
        threads.push({
          pStart: { x: 0, y: 0 },
          pEnd: { x: 0, y: p.threadLength },
          ux: 0,
          uy: 1,
          nx: 1,
          ny: 0,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      }

      dimensions.push(
        {
          kind: 'linear',
          p1: { x: eyeR_out, y: 0 },
          p2: { x: eyeR_out, y: p.shankLength },
          offset: 22,
          orientation: 'vertical',
          text: `L ${p.shankLength.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: -d / 2, y: 0 },
          p2: { x: -d / 2, y: p.threadLength },
          offset: -20,
          orientation: 'vertical',
          text: `T ${p.threadLength.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: -d / 2, y: p.shankLength * 0.55 },
          p2: { x: d / 2, y: p.shankLength * 0.55 },
          offset: 0,
          orientation: 'horizontal',
          text: `Ø${d.toFixed(1)}`,
        },
        {
          kind: 'diameter',
          center: { x: 0, y: eyeCy },
          radius: eyeR_in,
          angleDeg: 45,
          text: `EYE ID Ø${eyeID.toFixed(1)}`,
          leaderLength: 14,
        },
        {
          kind: 'diameter',
          center: { x: 0, y: eyeCy },
          radius: eyeR_out,
          angleDeg: 135,
          text: `EYE OD Ø${eyeOD.toFixed(1)}`,
          leaderLength: 14,
        }
      );
      if (p.threadLength > 0) {
        dimensions.push({
          kind: 'callout',
          target: { x: d / 2, y: p.threadLength * 0.5 },
          elbow: { x: eyeR_out + 12, y: Math.max(p.threadLength * 0.65, 20) },
          text: `M${d.toFixed(0)} × ${p.threadPitch}`,
        });
      }
    } else if (view === 'top') {
      const ringT = (eyeOD - eyeID) / 2;
      pushRect(-eyeR_out, -ringT / 2, eyeOD, ringT);
      outlineCircles.push({ cx: 0, cy: 0, r: d / 2 });
      centerlines.push({ x1: -eyeR_out - 6, y1: 0, x2: eyeR_out + 6, y2: 0 });
    } else if (view === 'side') {
      const ringT = (eyeOD - eyeID) / 2;
      pushRect(-d / 2, 0, d, p.shankLength);
      pushRect(-ringT / 2, p.shankLength, ringT, eyeOD);
      centerlines.push({ x1: 0, y1: -8, x2: 0, y2: p.shankLength + eyeOD + 8 });
    }
  } else if (productId === 'threaded-rod' || productId === 'stud-bolt') {
    const d = p.diameter;
    const L = p.overallLength;
    const minorR = Math.max(d * 0.36, d / 2 - 0.65 * p.threadPitch);

    if (view === 'front' || view === 'side') {
      pushRect(-L / 2, -d / 2, L, d);
      centerlines.push({ x1: -L / 2 - 8, y1: 0, x2: L / 2 + 8, y2: 0 });
      if (productId === 'threaded-rod') {
        threads.push({
          pStart: { x: -L / 2, y: 0 },
          pEnd: { x: L / 2, y: 0 },
          ux: 1,
          uy: 0,
          nx: 0,
          ny: 1,
          majorRadius: d / 2,
          minorRadius: minorR,
          pitch: p.threadPitch,
        });
      } else {
        if (p.threadLengthA > 0) {
          threads.push({
            pStart: { x: -L / 2, y: 0 },
            pEnd: { x: -L / 2 + p.threadLengthA, y: 0 },
            ux: 1,
            uy: 0,
            nx: 0,
            ny: 1,
            majorRadius: d / 2,
            minorRadius: minorR,
            pitch: p.threadPitch,
          });
        }
        if (p.threadLengthB > 0) {
          threads.push({
            pStart: { x: L / 2, y: 0 },
            pEnd: { x: L / 2 - p.threadLengthB, y: 0 },
            ux: -1,
            uy: 0,
            nx: 0,
            ny: 1,
            majorRadius: d / 2,
            minorRadius: minorR,
            pitch: p.threadPitch,
          });
        }
      }
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -L / 2, y: -d / 2 },
          p2: { x: L / 2, y: -d / 2 },
          offset: -Math.max(18, d * 1.4),
          orientation: 'horizontal',
          text: `L ${L.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: L / 2, y: -d / 2 },
          p2: { x: L / 2, y: d / 2 },
          offset: 16,
          orientation: 'vertical',
          text: `M${d.toFixed(0)} × ${p.threadPitch}`,
        }
      );
    } else if (view === 'top') {
      outlineCircles.push({ cx: 0, cy: 0, r: d / 2 });
      hiddenCircles.push({ cx: 0, cy: 0, r: minorR });
      centerlines.push({ x1: -d, y1: 0, x2: d, y2: 0 });
      centerlines.push({ x1: 0, y1: -d, x2: 0, y2: d });
    }
  } else if (productId === 'hex-nut') {
    const af = p.acrossFlats;
    const m = p.nutThickness;
    const d = p.diameter;
    const circumR = af / Math.sqrt(3);

    if (view === 'front') {
      pushRect(-af / 2, 0, af, m);
      outlines.push({ x1: -af / 4, y1: 0, x2: -af / 4, y2: m });
      outlines.push({ x1: af / 4, y1: 0, x2: af / 4, y2: m });
      hiddenLines.push({ x1: -d / 2, y1: 0, x2: -d / 2, y2: m });
      hiddenLines.push({ x1: d / 2, y1: 0, x2: d / 2, y2: m });
      centerlines.push({ x1: 0, y1: -4, x2: 0, y2: m + 4 });
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -af / 2, y: 0 },
          p2: { x: af / 2, y: 0 },
          offset: -10,
          orientation: 'horizontal',
          text: `AF ${af.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: af / 2, y: 0 },
          p2: { x: af / 2, y: m },
          offset: 10,
          orientation: 'vertical',
          text: `m ${m.toFixed(1)}`,
        }
      );
    } else if (view === 'top') {
      for (let i = 0; i < 6; i++) {
        const a1 = degToRad(i * 60 + 30);
        const a2 = degToRad((i + 1) * 60 + 30);
        outlines.push({
          x1: circumR * Math.cos(a1),
          y1: circumR * Math.sin(a1),
          x2: circumR * Math.cos(a2),
          y2: circumR * Math.sin(a2),
        });
      }
      outlineCircles.push({ cx: 0, cy: 0, r: af / 2 });
      outlineCircles.push({ cx: 0, cy: 0, r: d / 2 });
      centerlines.push({ x1: -circumR - 4, y1: 0, x2: circumR + 4, y2: 0 });
      centerlines.push({ x1: 0, y1: -circumR - 4, x2: 0, y2: circumR + 4 });
      dimensions.push({
        kind: 'diameter',
        center: { x: 0, y: 0 },
        radius: d / 2,
        angleDeg: 45,
        text: `M${d.toFixed(0)}`,
        leaderLength: 10,
      });
    } else if (view === 'side') {
      pushRect(-circumR, 0, 2 * circumR, m);
      outlines.push({ x1: 0, y1: 0, x2: 0, y2: m });
      hiddenLines.push({ x1: -d / 2, y1: 0, x2: -d / 2, y2: m });
      hiddenLines.push({ x1: d / 2, y1: 0, x2: d / 2, y2: m });
      centerlines.push({ x1: 0, y1: -4, x2: 0, y2: m + 4 });
    }
  } else if (productId === 'flat-washer') {
    const id = p.washerInsideDiameter;
    const od = p.washerOutsideDiameter;
    const t = p.washerThickness;

    if (view === 'front' || view === 'side') {
      pushRect(-od / 2, 0, od, t);
      hiddenLines.push({ x1: -id / 2, y1: 0, x2: -id / 2, y2: t });
      hiddenLines.push({ x1: id / 2, y1: 0, x2: id / 2, y2: t });
      centerlines.push({ x1: 0, y1: -4, x2: 0, y2: t + 4 });
      dimensions.push(
        {
          kind: 'linear',
          p1: { x: -od / 2, y: 0 },
          p2: { x: od / 2, y: 0 },
          offset: -10,
          orientation: 'horizontal',
          text: `OD Ø${od.toFixed(1)}`,
        },
        {
          kind: 'linear',
          p1: { x: od / 2, y: 0 },
          p2: { x: od / 2, y: t },
          offset: 10,
          orientation: 'vertical',
          text: `t ${t.toFixed(1)}`,
        }
      );
    } else if (view === 'top') {
      outlineCircles.push({ cx: 0, cy: 0, r: od / 2 });
      outlineCircles.push({ cx: 0, cy: 0, r: id / 2 });
      centerlines.push({ x1: -od / 2 - 4, y1: 0, x2: od / 2 + 4, y2: 0 });
      centerlines.push({ x1: 0, y1: -od / 2 - 4, x2: 0, y2: od / 2 + 4 });
      dimensions.push({
        kind: 'diameter',
        center: { x: 0, y: 0 },
        radius: id / 2,
        angleDeg: 45,
        text: `ID Ø${id.toFixed(1)}`,
        leaderLength: 10,
      });
    }
  } else {
    // Preview-only templates: clean schematic representation
    isSchematic = true;
    const d = p.diameter || 16;
    const L = p.overallLength || 200;
    if (productId === 'two-hole-clamp' || productId === 'pipe-hanger') {
      const Rin = (p.clampInsideDiameter || 80) / 2;
      const t = p.stripThickness || 4;
      outlineArcs.push({ cx: 0, cy: 0, r: Rin + t, startDeg: 0, endDeg: 180 });
      outlineArcs.push({ cx: 0, cy: 0, r: Rin, startDeg: 0, endDeg: 180 });
      outlines.push({ x1: -Rin - t - 25, y1: 0, x2: -Rin, y2: 0 });
      outlines.push({ x1: Rin, y1: 0, x2: Rin + t + 25, y2: 0 });
      outlines.push({ x1: -Rin - t - 25, y1: t, x2: -Rin - t, y2: t });
      outlines.push({ x1: Rin + t, y1: t, x2: Rin + t + 25, y2: t });
      outlines.push({ x1: -Rin - t - 25, y1: 0, x2: -Rin - t - 25, y2: t });
      outlines.push({ x1: Rin + t + 25, y1: 0, x2: Rin + t + 25, y2: t });
      centerlines.push({ x1: 0, y1: -10, x2: 0, y2: Rin + t + 15 });
    } else if (productId === 'square-head-bolt') {
      const af = p.acrossFlats || d * 1.5;
      const hd = p.nutThickness || d * 0.7;
      pushRect(-af / 2, 0, af, hd);
      pushRect(-d / 2, hd, d, L);
      centerlines.push({ x1: 0, y1: -6, x2: 0, y2: hd + L + 8 });
    } else if (productId === 'foundation-bolt') {
      pushRect(-d / 2, 35, d, L - 35);
      // Split tail schematic
      outlines.push({ x1: -d / 2, y1: 35, x2: -d * 1.3, y2: 0 });
      outlines.push({ x1: d / 2, y1: 35, x2: d * 1.3, y2: 0 });
      outlines.push({ x1: -d * 1.3, y1: 0, x2: -d * 0.4, y2: 0 });
      outlines.push({ x1: d * 0.4, y1: 0, x2: d * 1.3, y2: 0 });
      outlines.push({ x1: -d * 0.4, y1: 0, x2: 0, y2: 30 });
      outlines.push({ x1: d * 0.4, y1: 0, x2: 0, y2: 30 });
      centerlines.push({ x1: 0, y1: -8, x2: 0, y2: L + 8 });
    } else {
      // sag-rod
      pushRect(-L / 2, -d / 2, L, d);
      centerlines.push({ x1: -L / 2 - 10, y1: 0, x2: L / 2 + 10, y2: 0 });
    }
  }

  // Handle isometric 2D schematic projection by projecting front+depth wireframe cleanly
  if (view === 'isometric') {
    const front = buildViewGeometry2D(productId, p, 'front');
    const isoOutlines: Line2D[] = [];
    const isoAngle = degToRad(30);
    const cos30 = Math.cos(isoAngle);
    const sin30 = Math.sin(isoAngle);
    const projectIso = (x: number, y: number, z: number): Point2D => ({
      x: (x - z) * cos30,
      y: y + (x + z) * sin30 * 0.5,
    });

    const depth =
      productId === 'pipe-clamp'
        ? p.stripWidth / 2
        : productId === 'hex-nut'
          ? p.nutThickness / 2
          : (p.diameter || 12) * 0.45;

    for (const ln of front.outlines) {
      const a = projectIso(ln.x1, ln.y1, -depth);
      const b = projectIso(ln.x2, ln.y2, -depth);
      isoOutlines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      const a2 = projectIso(ln.x1, ln.y1, depth);
      const b2 = projectIso(ln.x2, ln.y2, depth);
      isoOutlines.push({ x1: a2.x, y1: a2.y, x2: b2.x, y2: b2.y });
    }
    // Sample outline arcs into isometric segments
    for (const arc of front.outlineArcs) {
      const steps = 20;
      let start = arc.startDeg;
      let end = arc.endDeg;
      if (end < start) end += 360;
      for (let i = 0; i < steps; i++) {
        const a1 = degToRad(start + ((end - start) * i) / steps);
        const a2 = degToRad(start + ((end - start) * (i + 1)) / steps);
        const p1 = projectIso(arc.cx + arc.r * Math.cos(a1), arc.cy + arc.r * Math.sin(a1), -depth);
        const p2 = projectIso(arc.cx + arc.r * Math.cos(a2), arc.cy + arc.r * Math.sin(a2), -depth);
        isoOutlines.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
        const q1 = projectIso(arc.cx + arc.r * Math.cos(a1), arc.cy + arc.r * Math.sin(a1), depth);
        const q2 = projectIso(arc.cx + arc.r * Math.cos(a2), arc.cy + arc.r * Math.sin(a2), depth);
        isoOutlines.push({ x1: q1.x, y1: q1.y, x2: q2.x, y2: q2.y });
      }
    }
    for (const c of front.outlineCircles) {
      const steps = 28;
      for (let i = 0; i < steps; i++) {
        const a1 = (2 * Math.PI * i) / steps;
        const a2 = (2 * Math.PI * (i + 1)) / steps;
        const p1 = projectIso(c.cx + c.r * Math.cos(a1), c.cy + c.r * Math.sin(a1), -depth);
        const p2 = projectIso(c.cx + c.r * Math.cos(a2), c.cy + c.r * Math.sin(a2), -depth);
        isoOutlines.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
      }
    }

    const bounds = computeBounds(isoOutlines, [], [], [], []);
    return {
      view: 'isometric',
      label: 'ISOMETRIC SCHEMATIC (NOT TO SCALE)',
      outlines: isoOutlines,
      outlineArcs: [],
      outlineCircles: [],
      hiddenLines: [],
      hiddenCircles: [],
      centerlines: [],
      centerArcs: [],
      centerCircles: [],
      threads: [],
      dimensions: [],
      bounds,
      isSchematic: true,
    };
  }

  const bounds = computeBounds(outlines, outlineArcs, outlineCircles, hiddenLines, centerlines);
  const viewLabels: Record<View2DType, string> = {
    front: 'FRONT ELEVATION (1ST ANGLE)',
    top: 'TOP PLAN VIEW',
    side: 'RIGHT SIDE VIEW',
    isometric: 'ISOMETRIC SCHEMATIC (NOT TO SCALE)',
  };

  return {
    view,
    label: viewLabels[view],
    outlines,
    outlineArcs,
    outlineCircles,
    hiddenLines,
    hiddenCircles,
    centerlines,
    centerArcs,
    centerCircles,
    threads,
    dimensions,
    bounds,
    isSchematic,
  };
}

function computeBounds(
  outlines: Line2D[],
  arcs: Arc2D[],
  circles: Circle2D[],
  hiddenLines: Line2D[],
  centerlines: Line2D[]
): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expand = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  for (const l of [...outlines, ...hiddenLines, ...centerlines]) {
    expand(l.x1, l.y1);
    expand(l.x2, l.y2);
  }
  for (const a of arcs) {
    let s = a.startDeg;
    let e = a.endDeg;
    if (e < s) e += 360;
    for (let i = 0; i <= 12; i++) {
      const rad = degToRad(s + ((e - s) * i) / 12);
      expand(a.cx + a.r * Math.cos(rad), a.cy + a.r * Math.sin(rad));
    }
  }
  for (const c of circles) {
    expand(c.cx - c.r, c.cy - c.r);
    expand(c.cx + c.r, c.cy + c.r);
  }

  if (!Number.isFinite(minX)) {
    return { minX: -50, minY: -50, maxX: 50, maxY: 50 };
  }
  return { minX, minY, maxX, maxY };
}
