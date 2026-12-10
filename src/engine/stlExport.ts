import * as THREE from 'three';

/**
 * Exports actual Three.js mesh geometry inside a Group to ASCII STL format.
 * Clearly labelled in the application as a prototype visualization mesh.
 */
export function exportGroupToASCIISTL(rootGroup: THREE.Group, solidName = 'DeepikaPrototype'): string {
  rootGroup.updateMatrixWorld(true);
  const lines: string[] = [`solid ${solidName}`];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  rootGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData?.excludeFromExport) return;

    const geom = obj.geometry;
    if (!geom) return;
    const pos = geom.getAttribute('position');
    if (!pos) return;

    const index = geom.getIndex();
    const matrixWorld = obj.matrixWorld;

    const emitTriangle = (i0: number, i1: number, i2: number) => {
      vA.fromBufferAttribute(pos, i0).applyMatrix4(matrixWorld);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(matrixWorld);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(matrixWorld);

      cb.subVectors(vC, vB);
      ab.subVectors(vA, vB);
      cb.cross(ab).normalize();

      if (!Number.isFinite(cb.x) || !Number.isFinite(cb.y) || !Number.isFinite(cb.z)) return;

      lines.push(`  facet normal ${cb.x.toFixed(6)} ${cb.y.toFixed(6)} ${cb.z.toFixed(6)}`);
      lines.push('    outer loop');
      lines.push(`      vertex ${vA.x.toFixed(5)} ${vA.y.toFixed(5)} ${vA.z.toFixed(5)}`);
      lines.push(`      vertex ${vB.x.toFixed(5)} ${vB.y.toFixed(5)} ${vB.z.toFixed(5)}`);
      lines.push(`      vertex ${vC.x.toFixed(5)} ${vC.y.toFixed(5)} ${vC.z.toFixed(5)}`);
      lines.push('    endloop');
      lines.push('  endfacet');
    };

    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        emitTriangle(index.getX(i), index.getX(i + 1), index.getX(i + 2));
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        emitTriangle(i, i + 1, i + 2);
      }
    }
  });

  lines.push(`endsolid ${solidName}`);
  return lines.join('\n');
}
