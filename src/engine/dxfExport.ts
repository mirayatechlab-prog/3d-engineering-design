import { ViewGeometry2D } from './geometry2d';

/**
 * Generates an authentic AutoCAD ASCII DXF file from deterministic 2D ViewGeometry2D primitives.
 * Units: Millimeters. Coordinates are 1:1 in mm (+Y up).
 */
export function generateDXFString(
  viewGeom: ViewGeometry2D,
  drawingNumber: string,
  revision: string
): string {
  const lines: string[] = [];
  const pushPair = (code: number | string, value: string | number) => {
    lines.push(String(code), String(value));
  };

  // HEADER SECTION
  pushPair(0, 'SECTION');
  pushPair(2, 'HEADER');
  pushPair(9, '$ACADVER');
  pushPair(1, 'AC1009'); // R12 compatible everywhere
  pushPair(9, '$INSUNITS');
  pushPair(70, 4); // Millimeters
  pushPair(0, 'ENDSEC');

  // TABLES SECTION (Layers)
  pushPair(0, 'SECTION');
  pushPair(2, 'TABLES');
  pushPair(0, 'TABLE');
  pushPair(2, 'LAYER');
  pushPair(70, 6);

  const addLayer = (name: string, color: number, ltype: string) => {
    pushPair(0, 'LAYER');
    pushPair(2, name);
    pushPair(70, 0);
    pushPair(62, color);
    pushPair(6, ltype);
  };
  addLayer('OUTLINE', 7, 'CONTINUOUS');
  addLayer('HIDDEN', 8, 'CONTINUOUS');
  addLayer('CENTERLINE', 1, 'CONTINUOUS');
  addLayer('THREAD', 3, 'CONTINUOUS');
  addLayer('DIMENSION', 5, 'CONTINUOUS');
  addLayer('ANNOTATION', 2, 'CONTINUOUS');

  pushPair(0, 'ENDTAB');
  pushPair(0, 'ENDSEC');

  // ENTITIES SECTION
  pushPair(0, 'SECTION');
  pushPair(2, 'ENTITIES');

  const writeLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    pushPair(0, 'LINE');
    pushPair(8, layer);
    pushPair(10, x1.toFixed(4));
    pushPair(20, y1.toFixed(4));
    pushPair(30, '0.0');
    pushPair(11, x2.toFixed(4));
    pushPair(21, y2.toFixed(4));
    pushPair(31, '0.0');
  };

  const writeArc = (
    layer: string,
    cx: number,
    cy: number,
    r: number,
    startDeg: number,
    endDeg: number
  ) => {
    pushPair(0, 'ARC');
    pushPair(8, layer);
    pushPair(10, cx.toFixed(4));
    pushPair(20, cy.toFixed(4));
    pushPair(30, '0.0');
    pushPair(40, r.toFixed(4));
    pushPair(50, ((startDeg % 360) + 360) % 360);
    pushPair(51, ((endDeg % 360) + 360) % 360);
  };

  const writeCircle = (layer: string, cx: number, cy: number, r: number) => {
    pushPair(0, 'CIRCLE');
    pushPair(8, layer);
    pushPair(10, cx.toFixed(4));
    pushPair(20, cy.toFixed(4));
    pushPair(30, '0.0');
    pushPair(40, r.toFixed(4));
  };

  const writeText = (layer: string, x: number, y: number, height: number, text: string) => {
    pushPair(0, 'TEXT');
    pushPair(8, layer);
    pushPair(10, x.toFixed(4));
    pushPair(20, y.toFixed(4));
    pushPair(30, '0.0');
    pushPair(40, height.toFixed(2));
    pushPair(1, text);
  };

  for (const l of viewGeom.outlines) {
    writeLine('OUTLINE', l.x1, l.y1, l.x2, l.y2);
  }
  for (const a of viewGeom.outlineArcs) {
    writeArc('OUTLINE', a.cx, a.cy, a.r, a.startDeg, a.endDeg);
  }
  for (const c of viewGeom.outlineCircles) {
    writeCircle('OUTLINE', c.cx, c.cy, c.r);
  }
  for (const l of viewGeom.hiddenLines) {
    writeLine('HIDDEN', l.x1, l.y1, l.x2, l.y2);
  }
  for (const c of viewGeom.hiddenCircles) {
    writeCircle('HIDDEN', c.cx, c.cy, c.r);
  }
  for (const l of viewGeom.centerlines) {
    writeLine('CENTERLINE', l.x1, l.y1, l.x2, l.y2);
  }
  for (const a of viewGeom.centerArcs) {
    writeArc('CENTERLINE', a.cx, a.cy, a.r, a.startDeg, a.endDeg);
  }
  for (const c of viewGeom.centerCircles) {
    writeCircle('CENTERLINE', c.cx, c.cy, c.r);
  }

  for (const t of viewGeom.threads) {
    const startX = t.pStart.x;
    const startY = t.pStart.y;
    const endX = t.pEnd.x;
    const endY = t.pEnd.y;
    const rMin = t.minorRadius;
    writeLine(
      'THREAD',
      startX + t.nx * rMin,
      startY + t.ny * rMin,
      endX + t.nx * rMin,
      endY + t.ny * rMin
    );
    writeLine(
      'THREAD',
      startX - t.nx * rMin,
      startY - t.ny * rMin,
      endX - t.nx * rMin,
      endY - t.ny * rMin
    );
    writeLine(
      'THREAD',
      endX - t.nx * t.majorRadius,
      endY - t.ny * t.majorRadius,
      endX + t.nx * t.majorRadius,
      endY + t.ny * t.majorRadius
    );
  }

  const dimTextHeight = Math.max(
    3,
    Math.min(12, Math.max(viewGeom.bounds.maxX - viewGeom.bounds.minX, viewGeom.bounds.maxY - viewGeom.bounds.minY) * 0.03)
  );
  for (const dim of viewGeom.dimensions) {
    if (dim.kind === 'linear') {
      let dx1 = dim.p1.x;
      let dy1 = dim.p1.y;
      let dx2 = dim.p2.x;
      let dy2 = dim.p2.y;
      if (dim.orientation === 'horizontal') {
        const targetY = (dim.offset >= 0 ? Math.max(dy1, dy2) : Math.min(dy1, dy2)) + dim.offset;
        dy1 = targetY;
        dy2 = targetY;
      } else if (dim.orientation === 'vertical') {
        const targetX = (dim.offset >= 0 ? Math.max(dx1, dx2) : Math.min(dx1, dx2)) + dim.offset;
        dx1 = targetX;
        dx2 = targetX;
      } else {
        const vx = dx2 - dx1;
        const vy = dy2 - dy1;
        const len = Math.hypot(vx, vy) || 1;
        const nx = -vy / len;
        const ny = vx / len;
        dx1 += nx * dim.offset;
        dy1 += ny * dim.offset;
        dx2 += nx * dim.offset;
        dy2 += ny * dim.offset;
      }
      writeLine('DIMENSION', dim.p1.x, dim.p1.y, dx1, dy1);
      writeLine('DIMENSION', dim.p2.x, dim.p2.y, dx2, dy2);
      writeLine('DIMENSION', dx1, dy1, dx2, dy2);
      writeText('DIMENSION', (dx1 + dx2) / 2, (dy1 + dy2) / 2 + 1.5, dimTextHeight, dim.text);
    } else if (dim.kind === 'radius' || dim.kind === 'diameter') {
      const rad = (dim.angleDeg * Math.PI) / 180;
      const px = dim.center.x + dim.radius * Math.cos(rad);
      const py = dim.center.y + dim.radius * Math.sin(rad);
      const leader = dim.leaderLength ?? 15;
      const ex = px + leader * Math.cos(rad);
      const ey = py + leader * Math.sin(rad);
      const dir = Math.cos(rad) >= 0 ? 1 : -1;
      const shelfX = ex + dir * 16;
      writeLine('DIMENSION', px, py, ex, ey);
      writeLine('DIMENSION', ex, ey, shelfX, ey);
      writeText('DIMENSION', Math.min(ex, shelfX), ey + 1.5, dimTextHeight, dim.text);
    } else if (dim.kind === 'callout') {
      const dir = dim.elbow.x >= dim.target.x ? 1 : -1;
      const shelfX = dim.elbow.x + dir * 18;
      writeLine('DIMENSION', dim.target.x, dim.target.y, dim.elbow.x, dim.elbow.y);
      writeLine('DIMENSION', dim.elbow.x, dim.elbow.y, shelfX, dim.elbow.y);
      writeText('DIMENSION', Math.min(dim.elbow.x, shelfX), dim.elbow.y + 1.5, dimTextHeight, dim.text);
    } else if (dim.kind === 'angle') {
      writeArc('DIMENSION', dim.vertex.x, dim.vertex.y, dim.arcRadius, dim.startDeg, dim.endDeg);
      const midRad = (((dim.startDeg + dim.endDeg) / 2) * Math.PI) / 180;
      writeText(
        'DIMENSION',
        dim.vertex.x + (dim.arcRadius + 5) * Math.cos(midRad),
        dim.vertex.y + (dim.arcRadius + 5) * Math.sin(midRad),
        dimTextHeight,
        dim.text
      );
    }
  }

  const noteY = viewGeom.bounds.minY - 22;
  writeText(
    'ANNOTATION',
    viewGeom.bounds.minX,
    noteY,
    4,
    `DEEPIKA ENGINEERING | ${drawingNumber} REV ${revision} | PROTOTYPE - NOT FOR MANUFACTURE`
  );

  pushPair(0, 'ENDSEC');
  pushPair(0, 'EOF');

  return lines.join('\n');
}
