import * as THREE from 'three';
import {
  AccessoriesConfig,
  Display3DMode,
  MaterialGradeId,
  ProductId,
  ProductParams,
  SurfaceFinishId,
} from '../types/engineering';
import { getResolvedPBRAppearance } from './materials';

export interface Build3DOptions {
  productId: ProductId;
  params: ProductParams;
  materialGrade: MaterialGradeId;
  surfaceFinish: SurfaceFinishId;
  accessories: AccessoriesConfig;
  displayMode: Display3DMode;
  detailedThreads: boolean;
  showReferencePipe?: boolean;
}

export function disposeObject3DResources(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments || child instanceof THREE.Line) {
      if (child.geometry) {
        child.geometry.dispose();
      }
      const mat = child.material;
      const disposeMat = (m: THREE.Material) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.roughnessMap) std.roughnessMap.dispose();
        if (std.bumpMap) std.bumpMap.dispose();
        m.dispose();
      };
      if (Array.isArray(mat)) {
        mat.forEach(disposeMat);
      } else if (mat) {
        disposeMat(mat);
      }
    }
  });
}

function createProceduralSurfaceTexture(
  materialId: MaterialGradeId,
  finishId: SurfaceFinishId
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (finishId === 'Hot Dip Galvanized') {
    // Crystalline zinc spangle variation
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 65; i++) {
      const x = ((i * 53) % size);
      const y = ((i * 97) % size);
      const r = 6 + (i % 10);
      const shade = 110 + ((i * 37) % 110);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + r, y + (i % 7) - 3);
      ctx.lineTo(x + (i % 5), y + r);
      ctx.closePath();
      ctx.fill();
    }
  } else if (
    finishId === 'Stainless Steel Polish' ||
    materialId === 'SS304' ||
    materialId === 'SS316'
  ) {
    // Fine brushed stainless linear grain
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const v = 115 + ((y * 29) % 45);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 1);
    }
  } else {
    // Subtle rolled mill-scale grain
    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 240; i++) {
      const x = (i * 41) % size;
      const y = (i * 73) % size;
      const v = 135 + ((i * 19) % 70);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createMaterial(
  displayMode: Display3DMode,
  colorHex: string,
  metalness: number,
  roughness: number,
  surfaceMap: THREE.CanvasTexture | null = null
): THREE.Material {
  if (displayMode === 'wireframe') {
    return new THREE.MeshBasicMaterial({
      color: '#60a5fa',
      wireframe: true,
    });
  }
  if (displayMode === 'transparent') {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness,
      roughness,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
  }
  if (displayMode === 'xray') {
    return new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness,
    roughness,
    ...(surfaceMap ? { roughnessMap: surfaceMap, bumpMap: surfaceMap, bumpScale: 0.08 } : {}),
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  });
}

function addMeshWithOptionalEdges(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  displayMode: Display3DMode,
  edgeColor = '#1e293b'
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (displayMode === 'shaded-edges' || displayMode === 'xray') {
    const edgesGeom = new THREE.EdgesGeometry(geometry, 24);
    const lineMat = new THREE.LineBasicMaterial({
      color: displayMode === 'xray' ? '#7dd3fc' : edgeColor,
      transparent: true,
      opacity: displayMode === 'xray' ? 0.85 : 0.45,
    });
    const edges = new THREE.LineSegments(edgesGeom, lineMat);
    edges.userData.excludeFromExport = true;
    mesh.add(edges);
  }
  return mesh;
}

function addCylinderBetween(
  parent: THREE.Group,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  displayMode: Display3DMode,
  radialSegments = 24
): void {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  if (len <= 0.01) return;
  const geom = new THREE.CylinderGeometry(radius, radius, len, radialSegments, 1, false);
  const mesh = addMeshWithOptionalEdges(parent, geom, material, displayMode);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

function addTorusArcXY(
  parent: THREE.Group,
  cx: number,
  cy: number,
  majorRadius: number,
  tubeRadius: number,
  startDeg: number,
  endDeg: number,
  material: THREE.Material,
  displayMode: Display3DMode
): void {
  let sweep = endDeg - startDeg;
  if (sweep < 0) sweep += 360;
  if (sweep <= 0.01 || majorRadius <= 0.01) return;
  const arcRad = (sweep * Math.PI) / 180;
  const tubularSegs = Math.max(12, Math.round((sweep / 90) * 18));
  const geom = new THREE.TorusGeometry(majorRadius, tubeRadius, 22, tubularSegs, arcRad);
  const mesh = addMeshWithOptionalEdges(parent, geom, material, displayMode);
  mesh.position.set(cx, cy, 0);
  mesh.rotation.z = (startDeg * Math.PI) / 180;
}

function addThreadVisualization(
  parent: THREE.Group,
  pStart: THREE.Vector3,
  pEnd: THREE.Vector3,
  majorR: number,
  pitch: number,
  detailed: boolean,
  material: THREE.Material
): void {
  const dir = new THREE.Vector3().subVectors(pEnd, pStart);
  const len = dir.length();
  if (len <= 0.5) return;
  const unit = dir.clone().normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);

  // Thread band (slightly recessed minor-diameter visual cue)
  const bandGeom = new THREE.CylinderGeometry(
    majorR * 1.008,
    majorR * 1.008,
    len,
    24,
    1,
    true
  );
  const bandMat = material.clone();
  if (bandMat instanceof THREE.MeshStandardMaterial) {
    bandMat.color = new THREE.Color(bandMat.color).multiplyScalar(0.76);
    bandMat.roughness = Math.min(1, bandMat.roughness + 0.18);
  }
  const bandMesh = new THREE.Mesh(bandGeom, bandMat);
  bandMesh.position.copy(pStart).add(pEnd).multiplyScalar(0.5);
  bandMesh.quaternion.copy(quat);
  bandMesh.userData.excludeFromExport = true;
  parent.add(bandMesh);

  // Thread rings (simplified: few markers; detailed: pitch-spaced coils up to cap)
  const step = detailed ? Math.max(1.2, pitch) : Math.max(4, pitch * 2.2);
  const maxRings = detailed ? 60 : 18;
  const count = Math.min(maxRings, Math.max(2, Math.floor(len / step)));
  const ringTubeR = detailed ? Math.min(0.45, pitch * 0.24) : Math.min(0.32, majorR * 0.045);
  const ringGeom = new THREE.TorusGeometry(majorR * 1.01, ringTubeR, 8, 22);
  const ringMat = bandMat.clone();

  for (let i = 1; i <= count; i++) {
    const t = (i / (count + 1)) * len;
    const ring = new THREE.Mesh(ringGeom.clone(), ringMat.clone());
    ring.position.copy(pStart).addScaledVector(unit, t);
    ring.quaternion.copy(quat);
    ring.rotateX(Math.PI / 2);
    ring.userData.excludeFromExport = true;
    parent.add(ring);
  }
  ringGeom.dispose();
  ringMat.dispose();
}

function createHexNutGeometry(diameter: number, af: number, height: number): THREE.ExtrudeGeometry {
  const circumR = af / Math.sqrt(3);
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const x = circumR * Math.cos(a);
    const y = circumR * Math.sin(a);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, diameter * 0.48, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: Math.min(0.8, height * 0.08),
    bevelSize: Math.min(0.8, af * 0.04),
    bevelSegments: 2,
    curveSegments: 24,
  });
  geom.rotateX(-Math.PI / 2);
  return geom;
}

function createWasherGeometry(id: number, od: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, od / 2, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, id / 2, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 32,
  });
  geom.rotateX(-Math.PI / 2);
  return geom;
}

function addAccessoriesAtEnd(
  parent: THREE.Group,
  tipPos: THREE.Vector3,
  inwardDir: THREE.Vector3, // direction from tip INTO the threaded leg
  threadLen: number,
  diameter: number,
  accessories: AccessoriesConfig,
  material: THREE.Material,
  displayMode: Display3DMode
): void {
  if (!accessories.showAssembly || threadLen <= 2) return;
  const nutAf = diameter * 1.55;
  const nutH = accessories.nutType === 'Lock Nut' ? diameter * 1.05 : diameter * 0.85;
  const washerId = diameter * 1.08;
  const washerOd = diameter * 2.05;
  const washerT = Math.max(1.5, diameter * 0.18);

  const outwardDir = inwardDir.clone().negate();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), inwardDir);

  let cursorDist = Math.min(threadLen * 0.45, Math.max(4, threadLen - (accessories.nutsPerLeg * nutH + accessories.washersPerLeg * washerT + 4)));
  if (cursorDist < 2) cursorDist = 2;

  const explodeStep = Math.max(8, accessories.explodeDistance);

  // Place washers closest to the workpiece (higher cursorDist), nuts closer to the tip
  for (let w = 0; w < accessories.washersPerLeg; w++) {
    const geom = createWasherGeometry(washerId, washerOd, washerT);
    const mesh = addMeshWithOptionalEdges(parent, geom, material, displayMode, '#0f172a');
    const assembledPos = tipPos.clone().addScaledVector(inwardDir, cursorDist - w * (washerT + 0.6));
    const explodedPos = tipPos
      .clone()
      .addScaledVector(outwardDir, explodeStep * 0.6 + w * explodeStep * 0.55);
    const activePos = accessories.explodedView ? explodedPos : assembledPos;
    mesh.position.copy(activePos);
    mesh.quaternion.copy(quat);
    mesh.userData.isAccessory = true;
    mesh.userData.assembledPos = assembledPos;
    mesh.userData.explodedPos = explodedPos;
  }

  const baseNutStart = Math.max(
    1.5,
    cursorDist - accessories.washersPerLeg * (washerT + 0.6) - nutH - 0.5
  );
  for (let n = 0; n < accessories.nutsPerLeg; n++) {
    const geom = createHexNutGeometry(diameter, nutAf, nutH);
    const mesh = addMeshWithOptionalEdges(parent, geom, material, displayMode, '#0f172a');

    // Visual nylon locking collar for Lock Nut
    if (accessories.nutType === 'Lock Nut' && displayMode !== 'wireframe') {
      const collarGeom = new THREE.TorusGeometry(diameter * 0.56, Math.max(0.6, diameter * 0.08), 10, 24);
      collarGeom.rotateX(Math.PI / 2);
      const collarMat = new THREE.MeshStandardMaterial({
        color: '#2563eb',
        roughness: 0.45,
        metalness: 0.1,
      });
      const collar = new THREE.Mesh(collarGeom, collarMat);
      collar.position.set(0, nutH * 0.88, 0);
      collar.userData.excludeFromExport = true;
      mesh.add(collar);
    }

    const assembledPos = tipPos
      .clone()
      .addScaledVector(inwardDir, Math.max(1, baseNutStart - n * (nutH + 1.2)));
    const explodedPos = tipPos
      .clone()
      .addScaledVector(
        outwardDir,
        explodeStep * (0.9 + accessories.washersPerLeg * 0.55 + n * 0.75)
      );
    const activePos = accessories.explodedView ? explodedPos : assembledPos;
    mesh.position.copy(activePos);
    mesh.quaternion.copy(quat);
    mesh.userData.isAccessory = true;
    mesh.userData.assembledPos = assembledPos;
    mesh.userData.explodedPos = explodedPos;
  }

  // Subtle guide line in exploded view
  if (accessories.explodedView && (accessories.nutsPerLeg > 0 || accessories.washersPerLeg > 0)) {
    const lineLen = explodeStep * (1.2 + accessories.washersPerLeg * 0.55 + accessories.nutsPerLeg * 0.75);
    const lineGeom = new THREE.BufferGeometry().setFromPoints([
      tipPos,
      tipPos.clone().addScaledVector(outwardDir, lineLen),
    ]);
    const lineMat = new THREE.LineDashedMaterial({
      color: '#38bdf8',
      dashSize: 3,
      gapSize: 2,
    });
    const line = new THREE.Line(lineGeom, lineMat);
    line.computeLineDistances();
    line.userData.excludeFromExport = true;
    parent.add(line);
  }
}

function addChamferedCylinder(
  parent: THREE.Group,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  chamferP1: boolean,
  chamferP2: boolean,
  material: THREE.Material,
  displayMode: Display3DMode,
  radialSegments = 24
): void {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  if (len <= 0.01) return;
  const unit = dir.clone().normalize();
  const chamfer = Math.min(radius * 0.22, 1.8, len * 0.15);
  const c1 = chamferP1 ? chamfer : 0;
  const c2 = chamferP2 ? chamfer : 0;
  const bodyLen = len - c1 - c2;
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);

  if (bodyLen > 0.01) {
    const start = p1.clone().addScaledVector(unit, c1);
    const end = p2.clone().addScaledVector(unit, -c2);
    const bodyGeom = new THREE.CylinderGeometry(radius, radius, bodyLen, radialSegments, 1, false);
    const mesh = addMeshWithOptionalEdges(parent, bodyGeom, material, displayMode);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.copy(quat);
  }
  if (c1 > 0.05) {
    const tipR = Math.max(radius * 0.65, radius - c1);
    const chGeom = new THREE.CylinderGeometry(radius, tipR, c1, radialSegments, 1, false);
    const mesh = addMeshWithOptionalEdges(parent, chGeom, material, displayMode);
    mesh.position.copy(p1).addScaledVector(unit, c1 * 0.5);
    mesh.quaternion.copy(quat);
  }
  if (c2 > 0.05) {
    const tipR = Math.max(radius * 0.65, radius - c2);
    const chGeom = new THREE.CylinderGeometry(tipR, radius, c2, radialSegments, 1, false);
    const mesh = addMeshWithOptionalEdges(parent, chGeom, material, displayMode);
    mesh.position.copy(p2).addScaledVector(unit, -c2 * 0.5);
    mesh.quaternion.copy(quat);
  }
}

function addReferencePipeZ(
  parent: THREE.Group,
  cx: number,
  cy: number,
  pipeRadius: number,
  lengthZ: number
): void {
  if (pipeRadius <= 1) return;
  const geom = new THREE.CylinderGeometry(pipeRadius, pipeRadius, lengthZ, 36, 1, true);
  geom.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    metalness: 0.2,
    roughness: 0.5,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(cx, cy, 0);
  mesh.userData.excludeFromExport = true;
  parent.add(mesh);
}

export function buildProduct3DGroup(opts: Build3DOptions): THREE.Group {
  const {
    productId,
    params: p,
    materialGrade,
    surfaceFinish,
    accessories,
    displayMode,
    detailedThreads,
    showReferencePipe = false,
  } = opts;
  const group = new THREE.Group();
  const appearance = getResolvedPBRAppearance(materialGrade, surfaceFinish);
  const surfaceTex = createProceduralSurfaceTexture(materialGrade, surfaceFinish);
  const mainMat = createMaterial(
    displayMode,
    appearance.color,
    appearance.metalness,
    appearance.roughness,
    surfaceTex
  );
  const accAppearance = getResolvedPBRAppearance(materialGrade, surfaceFinish);
  const accMat = createMaterial(
    displayMode,
    new THREE.Color(accAppearance.color).offsetHSL(0, 0, -0.04).getStyle(),
    accAppearance.metalness,
    Math.min(1, accAppearance.roughness + 0.05),
    surfaceTex ? surfaceTex.clone() : null
  );

  if (productId === 'round-u-bolt') {
    const r = p.diameter / 2;
    const Rcl = p.insideWidth / 2 + r;
    const cy = p.overallHeight - (p.insideWidth / 2 + p.diameter);

    addChamferedCylinder(group, new THREE.Vector3(-Rcl, 0, 0), new THREE.Vector3(-Rcl, cy, 0), r, p.leftThreadLength > 0, false, mainMat, displayMode);
    addChamferedCylinder(group, new THREE.Vector3(Rcl, 0, 0), new THREE.Vector3(Rcl, cy, 0), r, p.rightThreadLength > 0, false, mainMat, displayMode);
    addTorusArcXY(group, 0, cy, Rcl, r, 0, 180, mainMat, displayMode);

    if (showReferencePipe) {
      addReferencePipeZ(group, 0, cy, Math.max(2, p.insideWidth / 2 - 1), Math.max(80, p.insideWidth * 1.4));
    }

    if (p.leftThreadLength > 0) {
      addThreadVisualization(group, new THREE.Vector3(-Rcl, 0, 0), new THREE.Vector3(-Rcl, p.leftThreadLength, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(-Rcl, 0, 0), new THREE.Vector3(0, 1, 0), p.leftThreadLength, p.diameter, accessories, accMat, displayMode);
    }
    if (p.rightThreadLength > 0) {
      addThreadVisualization(group, new THREE.Vector3(Rcl, 0, 0), new THREE.Vector3(Rcl, p.rightThreadLength, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(Rcl, 0, 0), new THREE.Vector3(0, 1, 0), p.rightThreadLength, p.diameter, accessories, accMat, displayMode);
    }
  } else if (productId === 'square-u-bolt') {
    const r = p.diameter / 2;
    const halfIn = p.insideWidth / 2;
    const halfCl = halfIn + r;
    const Rcl = p.bendRadius + r;
    const Rout = p.bendRadius + p.diameter;
    const yCorner = p.overallHeight - Rout;
    const xFlat = halfIn - p.bendRadius;

    addChamferedCylinder(group, new THREE.Vector3(-halfCl, 0, 0), new THREE.Vector3(-halfCl, yCorner, 0), r, p.leftThreadLength > 0, false, mainMat, displayMode);
    addChamferedCylinder(group, new THREE.Vector3(halfCl, 0, 0), new THREE.Vector3(halfCl, yCorner, 0), r, p.rightThreadLength > 0, false, mainMat, displayMode);
    addCylinderBetween(group, new THREE.Vector3(-xFlat, p.overallHeight - r, 0), new THREE.Vector3(xFlat, p.overallHeight - r, 0), r, mainMat, displayMode);
    addTorusArcXY(group, -xFlat, yCorner, Rcl, r, 90, 180, mainMat, displayMode);
    addTorusArcXY(group, xFlat, yCorner, Rcl, r, 0, 90, mainMat, displayMode);

    if (p.leftThreadLength > 0) {
      addThreadVisualization(group, new THREE.Vector3(-halfCl, 0, 0), new THREE.Vector3(-halfCl, p.leftThreadLength, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(-halfCl, 0, 0), new THREE.Vector3(0, 1, 0), p.leftThreadLength, p.diameter, accessories, accMat, displayMode);
    }
    if (p.rightThreadLength > 0) {
      addThreadVisualization(group, new THREE.Vector3(halfCl, 0, 0), new THREE.Vector3(halfCl, p.rightThreadLength, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(halfCl, 0, 0), new THREE.Vector3(0, 1, 0), p.rightThreadLength, p.diameter, accessories, accMat, displayMode);
    }
  } else if (productId === 'j-bolt') {
    const r = p.diameter / 2;
    const L = p.overallLength;
    const Rh = p.hookInsideRadius;
    const Rc = Rh + r;
    const cy = Rh + p.diameter;
    const G = Math.max(2 * Rh, p.hookOpening);
    const Lflat = G - 2 * Rh;
    const cxLeft = r + Rh;
    const cxRight = cxLeft + Lflat;

    addChamferedCylinder(group, new THREE.Vector3(0, cy, 0), new THREE.Vector3(0, L, 0), r, false, p.threadLength > 0, mainMat, displayMode);
    addTorusArcXY(group, cxLeft, cy, Rc, r, 180, 270, mainMat, displayMode);
    if (Lflat > 0.01) {
      addCylinderBetween(group, new THREE.Vector3(cxLeft, r, 0), new THREE.Vector3(cxRight, r, 0), r, mainMat, displayMode);
    }
    addTorusArcXY(group, cxRight, cy, Rc, r, 270, 360, mainMat, displayMode);
    addCylinderBetween(group, new THREE.Vector3(cxRight + Rc, cy, 0), new THREE.Vector3(cxRight + Rc, cy + p.hookReturnLength, 0), r, mainMat, displayMode);

    if (p.threadLength > 0) {
      addThreadVisualization(group, new THREE.Vector3(0, L, 0), new THREE.Vector3(0, L - p.threadLength, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(0, L, 0), new THREE.Vector3(0, -1, 0), p.threadLength, p.diameter, accessories, accMat, displayMode);
    }
  } else if (productId === 'l-bolt') {
    const r = p.diameter / 2;
    const theta = (p.bendAngle * Math.PI) / 180;
    const alpha = Math.PI - theta;
    const Rcl = p.bendRadius + r;
    const tanHalf = Math.tan(alpha / 2);
    const setback = Rcl * tanHalf;
    const outerOffset = r * tanHalf;
    const LvCl = p.verticalLegLength - outerOffset;
    const LhCl = p.horizontalLegLength - outerOffset;
    const ux2 = Math.sin(theta);
    const uy2 = -Math.cos(theta);
    const t2x = setback * ux2;
    const t2y = setback * uy2;
    const cx = Rcl;
    const cy = setback;
    const ang1 = 180;
    let ang2 = (Math.atan2(t2y - cy, t2x - cx) * 180) / Math.PI;
    if (ang2 < ang1) ang2 += 360;

    addChamferedCylinder(group, new THREE.Vector3(0, setback, 0), new THREE.Vector3(0, LvCl, 0), r, false, p.threadLength > 0, mainMat, displayMode);
    addTorusArcXY(group, cx, cy, Rcl, r, ang1, ang2, mainMat, displayMode);
    addCylinderBetween(group, new THREE.Vector3(t2x, t2y, 0), new THREE.Vector3(LhCl * ux2, LhCl * uy2, 0), r, mainMat, displayMode);

    if (p.threadLength > 0) {
      addThreadVisualization(group, new THREE.Vector3(0, LvCl, 0), new THREE.Vector3(0, LvCl - p.threadLength, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(0, LvCl, 0), new THREE.Vector3(0, -1, 0), p.threadLength, p.diameter, accessories, accMat, displayMode);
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
    const RfCl = 1.5 * t;
    const cy = t / 2 + RfCl;
    const xFlangeStart = Rm + RfCl;
    const xTip = Rin + t + Lf;

    // 1. Curved saddle + two fillets extruded along Z by stripWidth
    const archShape = new THREE.Shape();
    // Start at right fillet bottom outer -> right saddle outer -> top -> left saddle outer -> left fillet bottom outer
    archShape.moveTo(xFlangeStart, 0);
    archShape.absarc(xFlangeStart, cy, 2 * t, -Math.PI / 2, Math.PI, true);
    archShape.absarc(0, cy, Rout, 0, Math.PI, false);
    archShape.absarc(-xFlangeStart, cy, 2 * t, 0, -Math.PI / 2, true);
    archShape.lineTo(-xFlangeStart, t);
    archShape.absarc(-xFlangeStart, cy, t, -Math.PI / 2, 0, false);
    archShape.absarc(0, cy, Rin, Math.PI, 0, true);
    archShape.absarc(xFlangeStart, cy, t, Math.PI, -Math.PI / 2, false);
    archShape.closePath();

    const archGeom = new THREE.ExtrudeGeometry(archShape, {
      depth: W,
      bevelEnabled: false,
      curveSegments: 36,
    });
    archGeom.translate(0, 0, -W / 2);
    addMeshWithOptionalEdges(group, archGeom, mainMat, displayMode);

    // 2. Left & right flat mounting flanges with ACTUAL circular through-holes
    for (const sign of [-1, 1] as const) {
      const fShape = new THREE.Shape();
      const xA = sign === 1 ? xFlangeStart : -xTip;
      const xB = sign === 1 ? xTip : -xFlangeStart;
      fShape.moveTo(xA, -W / 2);
      fShape.lineTo(xB, -W / 2);
      fShape.lineTo(xB, W / 2);
      fShape.lineTo(xA, W / 2);
      fShape.closePath();

      const holeX = sign * (ch / 2);
      const hole = new THREE.Path();
      hole.absarc(holeX, 0, dh / 2, 0, Math.PI * 2, true);
      fShape.holes.push(hole);

      const flangeGeom = new THREE.ExtrudeGeometry(fShape, {
        depth: t,
        bevelEnabled: false,
        curveSegments: 28,
      });
      // Rotate from XY to XZ (so extrusion depth goes along +Y from 0 to t)
      flangeGeom.rotateX(-Math.PI / 2);
      addMeshWithOptionalEdges(group, flangeGeom, mainMat, displayMode);
    }

    if (showReferencePipe) {
      addReferencePipeZ(group, 0, cy, p.pipeOutsideDiameter / 2, Math.max(W * 2.4, p.pipeOutsideDiameter * 1.2));
    }
  } else if (productId === 'eye-bolt') {
    const r = p.diameter / 2;
    const eyeRingR = (p.eyeInsideDiameter + p.eyeOutsideDiameter) / 4;
    const eyeTubeR = (p.eyeOutsideDiameter - p.eyeInsideDiameter) / 4;
    const eyeCy = p.shankLength + p.eyeOutsideDiameter / 2;

    addChamferedCylinder(group, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, p.shankLength + eyeTubeR * 0.5, 0), r, p.threadLength > 0, false, mainMat, displayMode);
    const eyeGeom = new THREE.TorusGeometry(eyeRingR, eyeTubeR, 24, 42);
    const eyeMesh = addMeshWithOptionalEdges(group, eyeGeom, mainMat, displayMode);
    eyeMesh.position.set(0, eyeCy, 0);

    if (p.threadLength > 0) {
      addThreadVisualization(group, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, p.threadLength, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), p.threadLength, p.diameter, accessories, accMat, displayMode);
    }
  } else if (productId === 'threaded-rod' || productId === 'stud-bolt') {
    const r = p.diameter / 2;
    const L = p.overallLength;
    addChamferedCylinder(group, new THREE.Vector3(-L / 2, 0, 0), new THREE.Vector3(L / 2, 0, 0), r, true, true, mainMat, displayMode);
    if (productId === 'threaded-rod') {
      addThreadVisualization(group, new THREE.Vector3(-L / 2, 0, 0), new THREE.Vector3(L / 2, 0, 0), r, p.threadPitch, detailedThreads, mainMat);
      addAccessoriesAtEnd(group, new THREE.Vector3(L / 2, 0, 0), new THREE.Vector3(-1, 0, 0), L * 0.4, p.diameter, accessories, accMat, displayMode);
    } else {
      if (p.threadLengthA > 0) {
        addThreadVisualization(group, new THREE.Vector3(-L / 2, 0, 0), new THREE.Vector3(-L / 2 + p.threadLengthA, 0, 0), r, p.threadPitch, detailedThreads, mainMat);
        addAccessoriesAtEnd(group, new THREE.Vector3(-L / 2, 0, 0), new THREE.Vector3(1, 0, 0), p.threadLengthA, p.diameter, accessories, accMat, displayMode);
      }
      if (p.threadLengthB > 0) {
        addThreadVisualization(group, new THREE.Vector3(L / 2, 0, 0), new THREE.Vector3(L / 2 - p.threadLengthB, 0, 0), r, p.threadPitch, detailedThreads, mainMat);
        addAccessoriesAtEnd(group, new THREE.Vector3(L / 2, 0, 0), new THREE.Vector3(-1, 0, 0), p.threadLengthB, p.diameter, accessories, accMat, displayMode);
      }
    }
  } else if (productId === 'hex-nut') {
    const geom = createHexNutGeometry(p.diameter, p.acrossFlats, p.nutThickness);
    addMeshWithOptionalEdges(group, geom, mainMat, displayMode);
  } else if (productId === 'flat-washer') {
    const geom = createWasherGeometry(p.washerInsideDiameter, p.washerOutsideDiameter, p.washerThickness);
    addMeshWithOptionalEdges(group, geom, mainMat, displayMode);
  } else {
    // Preview-only schematic 3D placeholder
    const r = (p.diameter || 16) / 2;
    const L = p.overallLength || 180;
    if (productId === 'two-hole-clamp' || productId === 'pipe-hanger') {
      const Rin = (p.clampInsideDiameter || 80) / 2;
      const t = p.stripThickness || 4;
      const W = p.stripWidth || 25;
      addTorusArcXY(group, 0, 0, Rin + t / 2, t / 2, 0, 180, mainMat, displayMode);
      const box = new THREE.BoxGeometry(Rin * 2 + 60, t, W);
      const m = addMeshWithOptionalEdges(group, box, mainMat, displayMode);
      m.position.set(0, -t / 2, 0);
    } else if (productId === 'square-head-bolt') {
      const af = p.acrossFlats || p.diameter * 1.5;
      const hd = p.nutThickness || p.diameter * 0.7;
      const headGeom = new THREE.BoxGeometry(af, hd, af);
      const head = addMeshWithOptionalEdges(group, headGeom, mainMat, displayMode);
      head.position.set(0, hd / 2, 0);
      addCylinderBetween(group, new THREE.Vector3(0, hd, 0), new THREE.Vector3(0, hd + L, 0), r, mainMat, displayMode);
    } else {
      addCylinderBetween(group, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, L, 0), r, mainMat, displayMode);
    }
  }

  // Center the generated assembly horizontally & put bottom at y = 0 for clean orbit & grid contact
  const bbox = new THREE.Box3().setFromObject(group);
  if (!bbox.isEmpty()) {
    const center = new THREE.Vector3();
    bbox.getCenter(center);
    group.position.set(-center.x, -bbox.min.y, -center.z);
  }

  // Dispose temporary materials that were cloned onto child meshes if unused
  mainMat.dispose();
  accMat.dispose();
  return group;
}
