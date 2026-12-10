import { MaterialGradeId, SurfaceFinishId } from '../types/engineering';

export interface MaterialDefinition {
  id: MaterialGradeId;
  label: string;
  standardNote: string;
  provisionalDensityKgM3: number;
  baseColorHex: string;
  baseMetalness: number;
  baseRoughness: number;
}

export interface SurfaceFinishDefinition {
  id: SurfaceFinishId;
  label: string;
  colorOverrideHex: string | null;
  metalnessOffset: number;
  roughnessOverride: number | null;
  appearanceNote: string;
}

export const MATERIALS: Record<MaterialGradeId, MaterialDefinition> = {
  'Mild Steel': {
    id: 'Mild Steel',
    label: 'Mild Steel (MS)',
    standardNote: 'Provisional carbon steel density (7850 kg/m³)',
    provisionalDensityKgM3: 7850,
    baseColorHex: '#7c8591',
    baseMetalness: 0.82,
    baseRoughness: 0.42,
  },
  IS2062: {
    id: 'IS2062',
    label: 'IS 2062 Structural Steel',
    standardNote: 'Provisional structural steel density (7850 kg/m³)',
    provisionalDensityKgM3: 7850,
    baseColorHex: '#6c7684',
    baseMetalness: 0.8,
    baseRoughness: 0.46,
  },
  EN8: {
    id: 'EN8',
    label: 'EN8 (080M40) Medium Carbon',
    standardNote: 'Provisional medium carbon steel density (7850 kg/m³)',
    provisionalDensityKgM3: 7850,
    baseColorHex: '#68717d',
    baseMetalness: 0.85,
    baseRoughness: 0.36,
  },
  SS304: {
    id: 'SS304',
    label: 'SS 304 Austenitic Stainless',
    standardNote: 'Provisional SS304 density (7930 kg/m³)',
    provisionalDensityKgM3: 7930,
    baseColorHex: '#c8d1dc',
    baseMetalness: 0.92,
    baseRoughness: 0.24,
  },
  SS316: {
    id: 'SS316',
    label: 'SS 316 Marine Stainless',
    standardNote: 'Provisional SS316 density (8000 kg/m³)',
    provisionalDensityKgM3: 8000,
    baseColorHex: '#cfd7e2',
    baseMetalness: 0.94,
    baseRoughness: 0.22,
  },
  'Alloy Steel': {
    id: 'Alloy Steel',
    label: 'Alloy Steel (e.g. B7 / 4140)',
    standardNote: 'Provisional alloy steel density (7850 kg/m³)',
    provisionalDensityKgM3: 7850,
    baseColorHex: '#596370',
    baseMetalness: 0.86,
    baseRoughness: 0.34,
  },
  Custom: {
    id: 'Custom',
    label: 'Custom Material',
    standardNote: 'User-defined provisional density',
    provisionalDensityKgM3: 7850,
    baseColorHex: '#8490a0',
    baseMetalness: 0.8,
    baseRoughness: 0.4,
  },
};

export const SURFACE_FINISHES: Record<SurfaceFinishId, SurfaceFinishDefinition> = {
  Plain: {
    id: 'Plain',
    label: 'Plain / Self Finish',
    colorOverrideHex: null,
    metalnessOffset: 0,
    roughnessOverride: null,
    appearanceNote: 'Illustrative bare metal appearance',
  },
  Black: {
    id: 'Black',
    label: 'Black Oxide / As-Rolled',
    colorOverrideHex: '#2f353d',
    metalnessOffset: -0.15,
    roughnessOverride: 0.62,
    appearanceNote: 'Illustrative dark oxide finish',
  },
  'Zinc Plated': {
    id: 'Zinc Plated',
    label: 'Electro Zinc Plated (Cr3)',
    colorOverrideHex: '#bfc9d6',
    metalnessOffset: 0.08,
    roughnessOverride: 0.25,
    appearanceNote: 'Illustrative bright zinc electroplate',
  },
  'Hot Dip Galvanized': {
    id: 'Hot Dip Galvanized',
    label: 'Hot Dip Galvanized (HDG)',
    colorOverrideHex: '#9da7b3',
    metalnessOffset: -0.08,
    roughnessOverride: 0.56,
    appearanceNote: 'Illustrative matte spangled zinc coating',
  },
  'Stainless Steel Polish': {
    id: 'Stainless Steel Polish',
    label: 'Stainless Steel Polish',
    colorOverrideHex: '#dde5ef',
    metalnessOffset: 0.1,
    roughnessOverride: 0.14,
    appearanceNote: 'Illustrative mirror-brushed stainless appearance',
  },
};

export function getResolvedPBRAppearance(
  materialId: MaterialGradeId,
  finishId: SurfaceFinishId
): { color: string; metalness: number; roughness: number } {
  const mat = MATERIALS[materialId];
  const fin = SURFACE_FINISHES[finishId];
  const color = fin.colorOverrideHex ?? mat.baseColorHex;
  const metalness = Math.max(0.1, Math.min(1, mat.baseMetalness + fin.metalnessOffset));
  const roughness = fin.roughnessOverride ?? mat.baseRoughness;
  return { color, metalness, roughness };
}

/** Standard coarse metric thread pitches (mm) for quick defaults */
export const METRIC_COARSE_PITCHES: Array<{ diameter: number; pitch: number }> = [
  { diameter: 6, pitch: 1.0 },
  { diameter: 8, pitch: 1.25 },
  { diameter: 10, pitch: 1.5 },
  { diameter: 12, pitch: 1.75 },
  { diameter: 14, pitch: 2.0 },
  { diameter: 16, pitch: 2.0 },
  { diameter: 18, pitch: 2.5 },
  { diameter: 20, pitch: 2.5 },
  { diameter: 22, pitch: 2.5 },
  { diameter: 24, pitch: 3.0 },
  { diameter: 27, pitch: 3.0 },
  { diameter: 30, pitch: 3.5 },
  { diameter: 36, pitch: 4.0 },
  { diameter: 42, pitch: 4.5 },
  { diameter: 48, pitch: 5.0 },
];

export function suggestCoarsePitch(diameter: number): number {
  let closest = METRIC_COARSE_PITCHES[0];
  let bestDiff = Math.abs(diameter - closest.diameter);
  for (const entry of METRIC_COARSE_PITCHES) {
    const diff = Math.abs(diameter - entry.diameter);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = entry;
    }
  }
  return closest.pitch;
}

export const PIPE_NB_OPTIONS: Array<{ label: string; odMm: number }> = [
  { label: '15 NB (21.3 mm)', odMm: 21.3 },
  { label: '20 NB (26.9 mm)', odMm: 26.9 },
  { label: '25 NB (33.7 mm)', odMm: 33.7 },
  { label: '32 NB (42.4 mm)', odMm: 42.4 },
  { label: '40 NB (48.3 mm)', odMm: 48.3 },
  { label: '50 NB (60.3 mm)', odMm: 60.3 },
  { label: '65 NB (76.1 mm)', odMm: 76.1 },
  { label: '80 NB (88.9 mm)', odMm: 88.9 },
  { label: '100 NB (114.3 mm)', odMm: 114.3 },
  { label: '125 NB (139.7 mm)', odMm: 139.7 },
  { label: '150 NB (168.3 mm)', odMm: 168.3 },
  { label: '200 NB (219.1 mm)', odMm: 219.1 },
  { label: 'Custom', odMm: 0 },
];
