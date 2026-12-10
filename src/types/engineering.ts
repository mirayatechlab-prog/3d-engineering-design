export type ProductCategory =
  | 'Bolts'
  | 'Rods'
  | 'Clamps'
  | 'Nuts and Washers'
  | 'Foundation Fasteners';

export type ProductId =
  | 'round-u-bolt'
  | 'square-u-bolt'
  | 'j-bolt'
  | 'l-bolt'
  | 'pipe-clamp'
  | 'eye-bolt'
  | 'threaded-rod'
  | 'stud-bolt'
  | 'hex-nut'
  | 'flat-washer'
  | 'foundation-bolt'
  | 'square-head-bolt'
  | 'two-hole-clamp'
  | 'pipe-hanger'
  | 'sag-rod';

export type MaterialGradeId =
  | 'Mild Steel'
  | 'IS2062'
  | 'EN8'
  | 'SS304'
  | 'SS316'
  | 'Alloy Steel'
  | 'Custom';

export type SurfaceFinishId =
  | 'Plain'
  | 'Black'
  | 'Zinc Plated'
  | 'Hot Dip Galvanized'
  | 'Stainless Steel Polish';

export type NutType = 'Hex Nut' | 'Lock Nut';
export type WasherType = 'Flat Washer';

export interface AccessoriesConfig {
  showAssembly: boolean;
  explodedView: boolean;
  explodeDistance: number; // mm
  nutsPerLeg: number;
  washersPerLeg: number;
  nutType: NutType;
  washerType: WasherType;
}

export interface ProductParams {
  // Common bar / thread
  diameter: number; // d (mm)
  threadPitch: number; // P (mm)
  quantity: number;

  // Round U-Bolt & Square U-Bolt
  insideWidth: number; // W (mm)
  overallHeight: number; // H (mm)
  leftThreadLength: number; // T1 (mm)
  rightThreadLength: number; // T2 (mm)
  symmetricThreads: boolean;
  bendRadius: number; // R inside bend radius (mm)
  pipeNominalBore: string; // e.g., "65 NB" or "Custom"

  // J-Bolt
  overallLength: number; // L_total (mm)
  straightShankLength: number; // L_shank (mm)
  hookInsideRadius: number; // R_hook (mm)
  hookOpening: number; // G (mm)
  hookReturnLength: number; // L_ret (mm)
  hookAngle: number; // deg (default 180 for standard J)
  threadLength: number; // T (mm)

  // L-Bolt
  verticalLegLength: number; // Lv (mm)
  horizontalLegLength: number; // Lh (mm)
  bendAngle: number; // deg (default 90)

  // Pipe Clamp
  pipeOutsideDiameter: number; // OD (mm)
  clampInsideDiameter: number; // ID (mm)
  stripWidth: number; // b (mm)
  stripThickness: number; // t (mm)
  flangeLength: number; // Lf (mm)
  mountingHoleDiameter: number; // dh (mm)
  mountingHoleCenterDist: number; // C_hole (mm)

  // Eye Bolt
  eyeInsideDiameter: number; // ID_eye (mm)
  eyeOutsideDiameter: number; // OD_eye (mm)
  shankLength: number; // L_shank (mm)

  // Stud Bolt
  threadLengthA: number; // Ta (mm)
  threadLengthB: number; // Tb (mm)

  // Hex Nut & Flat Washer
  acrossFlats: number; // AF (mm)
  nutThickness: number; // m (mm)
  washerInsideDiameter: number; // id (mm)
  washerOutsideDiameter: number; // od (mm)
  washerThickness: number; // t (mm)
}

export interface TolerancesConfig {
  diameterTol: string;
  lengthTol: string;
  widthTol: string;
  bendAngleTol: string;
  threadSpec: string;
}

export interface TitleBlockMetadata {
  productName: string;
  drawingNumber: string;
  customerReference: string;
  customerPartNumber: string;
  drawingRevision: string;
  drawingDate: string;
  units: 'MM';
  scaleLabel: string;
  drawnBy: string;
  checkedBy: string;
  approvedBy: string;
  sheetNumber: string;
  status: 'DRAFT' | 'APPROVED';
}

export interface CostEstimationConfig {
  materialRatePerKg: number;
  cuttingCostPerUnit: number;
  threadingCostPerUnit: number;
  bendingCostPerUnit: number;
  surfaceFinishCostPerUnit: number;
  accessoryCostPerUnit: number;
  otherProcessingCostPerUnit: number;
  markupPercent: number;
}

export interface ValidationIssue {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface WeightSummary {
  developedLengthMm: number | null;
  crossSectionAreaMm2: number | null;
  unitVolumeMm3: number;
  removedHoleVolumeMm3: number;
  unitWeightKg: number;
  accessoriesUnitWeightKg: number;
  totalProductWeightKg: number;
  totalWithAccessoriesWeightKg: number;
  isExactGeometricEstimate: boolean;
}

export type WorkspaceTab = '2d' | '3d' | 'split' | 'multiview' | 'specs';
export type View2DType = 'front' | 'top' | 'side' | 'isometric';
export type Display3DMode =
  | 'shaded'
  | 'shaded-edges'
  | 'wireframe'
  | 'transparent'
  | 'xray';

export interface Drawing2DOptions {
  showDimensions: boolean;
  showCenterlines: boolean;
  showGrid: boolean;
  showThreads: boolean;
  showAnnotations: boolean;
  lightPaperBackground: boolean;
}

export interface Viewport3DOptions {
  cameraType: 'perspective' | 'orthographic';
  displayMode: Display3DMode;
  detailedThreads: boolean;
  autoRotate: boolean;
  showGrid: boolean;
  showAxes: boolean;
  showReferencePipe: boolean;
}

export interface DrawingStateSnapshot {
  id: string;
  productId: ProductId;
  params: ProductParams;
  materialGrade: MaterialGradeId;
  customDensityKgM3: number;
  surfaceFinish: SurfaceFinishId;
  accessories: AccessoriesConfig;
  tolerances: TolerancesConfig;
  notes: string[];
  titleBlock: TitleBlockMetadata;
  costConfig: CostEstimationConfig;
  updatedAt: string;
  revisionNote: string;
}

export interface SavedDrawingRecord {
  id: string;
  name: string;
  favourite: boolean;
  revisions: DrawingStateSnapshot[];
  activeRevisionIndex: number;
  lastModified: string;
}

export interface ProductTemplateMeta {
  id: ProductId;
  name: string;
  shortName: string;
  category: ProductCategory;
  description: string;
  implementedLevel: 'full' | 'preview';
  supportsAccessories: boolean;
  supportsThreads: boolean;
  defaultParams: ProductParams;
}
