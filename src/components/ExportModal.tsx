import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Download,
  Printer,
  FileCode2,
  Image as ImageIcon,
  FileJson,
  Box,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import {
  AccessoriesConfig,
  Drawing2DOptions,
  MaterialGradeId,
  ProductId,
  ProductParams,
  SurfaceFinishId,
  TitleBlockMetadata,
  TolerancesConfig,
  ValidationIssue,
  View2DType,
  WeightSummary,
} from '../types/engineering';
import { buildViewGeometry2D } from '../engine/geometry2d';
import { generateDXFString } from '../engine/dxfExport';
import { buildProduct3DGroup, disposeObject3DResources } from '../engine/geometry3d';
import { exportGroupToASCIISTL } from '../engine/stlExport';
import { Drawing2DCanvas } from './Drawing2DCanvas';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: ProductId;
  params: ProductParams;
  materialGrade: MaterialGradeId;
  customDensityKgM3: number;
  surfaceFinish: SurfaceFinishId;
  accessories: AccessoriesConfig;
  tolerances: TolerancesConfig;
  notes: string[];
  titleBlock: TitleBlockMetadata;
  weightSummary: WeightSummary;
  validationIssues: ValidationIssue[];
  svgElementRef: React.RefObject<SVGSVGElement>;
}

function triggerDownload(filename: string, content: BlobPart, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  productId,
  params,
  materialGrade,
  customDensityKgM3,
  surfaceFinish,
  accessories,
  tolerances,
  notes,
  titleBlock,
  weightSummary,
  validationIssues,
  svgElementRef,
}) => {
  const [paperSize, setPaperSize] = useState<'A4' | 'A3'>('A4');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [viewChoice, setViewChoice] = useState<View2DType | 'multiview'>('front');
  const [includeDimensions, setIncludeDimensions] = useState(true);
  const [includeCenterlines, setIncludeCenterlines] = useState(true);
  const [includeTitleBlock, setIncludeTitleBlock] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const previewSvgRef = useRef<SVGSVGElement>(null);

  const hasErrors = validationIssues.some((i) => i.severity === 'error');
  const safeBaseName = `${titleBlock.drawingNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_REV${titleBlock.drawingRevision}`;

  const previewOptions: Drawing2DOptions = useMemo(
    () => ({
      showDimensions: includeDimensions,
      showCenterlines: includeCenterlines,
      showGrid: false,
      showThreads: true,
      showAnnotations: includeTitleBlock,
      lightPaperBackground: true,
    }),
    [includeDimensions, includeCenterlines, includeTitleBlock]
  );

  if (!isOpen) return null;

  const buildStandaloneSVGString = (): string | null => {
    const svgEl = previewSvgRef.current ?? svgElementRef.current;
    if (!svgEl) return null;
    const serializer = new XMLSerializer();
    let raw = serializer.serializeToString(svgEl);
    if (!raw.includes('xmlns="http://www.w3.org/2000/svg"')) {
      raw = raw.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    }
    return raw;
  };

  const handleExportSVG = () => {
    if (hasErrors) return;
    const svgStr = buildStandaloneSVGString();
    if (!svgStr) {
      setStatusMessage('Switch to 2D / Split view or preview to serialize SVG.');
      return;
    }
    triggerDownload(`${safeBaseName}_${viewChoice}.svg`, svgStr, 'image/svg+xml;charset=utf-8');
    setStatusMessage(`Exported ${safeBaseName}_${viewChoice}.svg`);
  };

  const handleExportPNG = () => {
    if (hasErrors) return;
    const svgStr = buildStandaloneSVGString();
    if (!svgStr) {
      setStatusMessage('Could not capture SVG preview for PNG export.');
      return;
    }
    const img = new Image();
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const w = paperSize === 'A3' ? 2400 : 1800;
      const h = orientation === 'landscape' ? Math.round(w * 0.707) : Math.round(w * 1.414);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 40, 40, w - 80, h - 180);
        if (includeTitleBlock) {
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.strokeRect(40, h - 130, w - 80, 95);
          ctx.fillStyle = '#1E3A5F';
          ctx.font = 'bold 22px sans-serif';
          ctx.fillText('DEEPIKA ENGINEERING — ENGINEERING DRAWING STUDIO', 60, h - 95);
          ctx.fillStyle = '#0f172a';
          ctx.font = '18px monospace';
          ctx.fillText(
            `${titleBlock.productName} | ${titleBlock.drawingNumber} REV ${titleBlock.drawingRevision} | ${materialGrade} (${surfaceFinish})`,
            60,
            h - 62
          );
          if (includeWatermark) {
            ctx.fillStyle = '#b45309';
            ctx.font = 'bold 16px sans-serif';
            ctx.fillText('PROTOTYPE — NOT FOR MANUFACTURE', w - 420, h - 95);
          }
        }
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            triggerDownload(`${safeBaseName}_${viewChoice}.png`, pngBlob, 'image/png');
            setStatusMessage(`Exported ${safeBaseName}_${viewChoice}.png (${w}×${h})`);
          }
          URL.revokeObjectURL(url);
        }, 'image/png');
      } else {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatusMessage('PNG rasterization failed in browser.');
    };
    img.src = url;
  };

  const handleExportDXF = () => {
    if (hasErrors) return;
    const targetView: View2DType = viewChoice === 'multiview' ? 'front' : viewChoice;
    const geom = buildViewGeometry2D(productId, params, targetView);
    const dxf = generateDXFString(geom, titleBlock.drawingNumber, titleBlock.drawingRevision);
    triggerDownload(`${safeBaseName}_${targetView}.dxf`, dxf, 'application/dxf');
    setStatusMessage(`Exported real CAD entities to ${safeBaseName}_${targetView}.dxf`);
  };

  const handleExportSTL = () => {
    if (hasErrors) return;
    const group = buildProduct3DGroup({
      productId,
      params,
      materialGrade,
      surfaceFinish,
      accessories,
      displayMode: 'shaded',
      detailedThreads: false,
    });
    const stl = exportGroupToASCIISTL(group, safeBaseName);
    disposeObject3DResources(group);
    triggerDownload(`${safeBaseName}_prototype_mesh.stl`, stl, 'model/stl');
    setStatusMessage(
      `Exported ${safeBaseName}_prototype_mesh.stl (Prototype visualization mesh — not approved manufacturing geometry)`
    );
  };

  const handleExportJSON = () => {
    const payload = {
      schema: 'deepika-engineering-drawing-v1',
      prototypeDisclaimer: 'PROTOTYPE — NOT FOR MANUFACTURE',
      productId,
      params,
      materialGrade,
      provisionalDensityKgM3: customDensityKgM3,
      surfaceFinish,
      accessories,
      tolerances,
      notes,
      titleBlock,
      theoreticalWeightSummary: weightSummary,
      exportedAt: new Date().toISOString(),
    };
    triggerDownload(
      `${safeBaseName}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setStatusMessage(`Exported ${safeBaseName}.json`);
  };

  const handlePrintPDF = () => {
    if (hasErrors) return;
    setStatusMessage('Opening browser print dialog (choose Save as PDF for PDF output)...');
    setTimeout(() => window.print(), 150);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 print:static print:inset-auto print:bg-white print:p-0">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131c28] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182332] no-print">
          <div>
            <h2 className="text-sm font-bold text-[#1E3A5F] dark:text-sky-300">
              Export & Print Configuration — {titleBlock.drawingNumber} (Rev{' '}
              {titleBlock.drawingRevision})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Configure sheet options, preview layout, and download CAD/vector/mesh deliverables.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {hasErrors && (
          <div className="mx-4 mt-3 p-2.5 rounded border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 text-xs flex items-center gap-2 no-print">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Geometry export is disabled because current parameters contain validation errors. Fix dimensions before exporting.
            </span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 print:block print:p-0 print:overflow-visible">
          {/* Left Configuration & Export Actions */}
          <div className="lg:col-span-4 space-y-4 no-print">
            <div className="p-3 rounded-md border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
              <div className="font-bold uppercase tracking-wider text-[11px] text-slate-600 dark:text-slate-300">
                Sheet & View Setup
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Paper Size</label>
                  <select
                    value={paperSize}
                    onChange={(e) => setPaperSize(e.target.value as 'A4' | 'A3')}
                    className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1 text-xs"
                  >
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="A3">A3 (297 × 420 mm)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-0.5">Orientation</label>
                  <select
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as 'landscape' | 'portrait')}
                    className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1 text-xs"
                  >
                    <option value="landscape">Landscape</option>
                    <option value="portrait">Portrait</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-500 block mb-0.5">Drawing View</label>
                <select
                  value={viewChoice}
                  onChange={(e) => setViewChoice(e.target.value as View2DType | 'multiview')}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1 text-xs"
                >
                  <option value="front">Front Elevation</option>
                  <option value="top">Top Plan</option>
                  <option value="side">Right Side View</option>
                  <option value="isometric">Isometric Schematic</option>
                  <option value="multiview">Multi-view (Uses Front for DXF)</option>
                </select>
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-200 dark:border-slate-700">
                {[
                  ['Dimensions', includeDimensions, setIncludeDimensions],
                  ['Centerlines', includeCenterlines, setIncludeCenterlines],
                  ['Title Block & Material Info', includeTitleBlock, setIncludeTitleBlock],
                  ['Engineering Notes', includeNotes, setIncludeNotes],
                  ['Prototype Watermark', includeWatermark, setIncludeWatermark],
                ].map(([label, val, setter]) => (
                  <label key={String(label)} className="flex items-center justify-between cursor-pointer">
                    <span>{String(label)}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) => (setter as (b: boolean) => void)(e.target.checked)}
                      className="accent-[#0D9488]"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Export Buttons */}
            <div className="space-y-1.5">
              <div className="font-bold uppercase tracking-wider text-[11px] text-slate-600 dark:text-slate-300">
                Download / Print Deliverables
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={hasErrors || viewChoice === 'multiview'}
                  onClick={handleExportSVG}
                  title={
                    viewChoice === 'multiview'
                      ? 'Select Front, Top, Side, or Iso for single-view SVG export'
                      : 'Download SVG Vector'
                  }
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#1E3A5F] hover:bg-[#162d4b] text-white text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  SVG Vector
                </button>
                <button
                  type="button"
                  disabled={hasErrors || viewChoice === 'multiview'}
                  onClick={handleExportPNG}
                  title={
                    viewChoice === 'multiview'
                      ? 'Select Front, Top, Side, or Iso for single-view PNG export'
                      : 'Download PNG Image'
                  }
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#0D9488] hover:bg-[#0b7e74] text-white text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  PNG Image
                </button>
                <button
                  type="button"
                  disabled={hasErrors || viewChoice === 'multiview'}
                  onClick={handleExportDXF}
                  title={
                    viewChoice === 'multiview'
                      ? 'DXF requires a single 2D view (Front, Top, or Side)'
                      : 'Download ASCII DXF CAD entities'
                  }
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  DXF (2D CAD)
                </button>
                <button
                  type="button"
                  disabled={hasErrors}
                  onClick={handleExportSTL}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  STL (3D Mesh)
                </button>
                <button
                  type="button"
                  onClick={handleExportJSON}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  JSON Data
                </button>
                <button
                  type="button"
                  disabled={hasErrors}
                  onClick={handlePrintPDF}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / PDF
                </button>
              </div>
              {viewChoice === 'multiview' && (
                <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                  Multi-view sheet exports via <strong>Print / PDF</strong>. Switch view to Front, Top, Side, or Iso for single-view SVG, PNG, or DXF.
                </p>
              )}
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                STL exports the 3D visualization mesh (prototype only, not approved manufacturing geometry). DXF exports real LINE/ARC/CIRCLE entities in mm.
              </p>
              {statusMessage && (
                <div className="p-2 rounded bg-teal-500/15 border border-teal-500/30 text-[11px] text-teal-800 dark:text-teal-200 flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Live Sheet Preview */}
          <div className="lg:col-span-8 flex flex-col print:w-full">
            <div className="text-[11px] font-semibold text-slate-500 mb-1.5 no-print">
              Live Print / Export Sheet Preview ({paperSize} {orientation})
            </div>
            <div
              id="print-export-sheet"
              className="relative flex-1 min-h-[420px] bg-white text-slate-900 border-2 border-slate-800 rounded-sm p-2 flex flex-col print:min-h-[92vh]"
            >
              {includeWatermark && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20 opacity-10 rotate-[-24deg]">
                  <span className="text-3xl sm:text-5xl font-black tracking-widest text-amber-700 border-4 border-amber-700 px-4 py-2">
                    PROTOTYPE — NOT FOR MANUFACTURE
                  </span>
                </div>
              )}
              {viewChoice === 'multiview' ? (
                <div className="flex-1 min-h-[300px] grid grid-cols-2 grid-rows-2 gap-1">
                  {(['front', 'side', 'top', 'isometric'] as View2DType[]).map((v) => (
                    <Drawing2DCanvas
                      key={v}
                      productId={productId}
                      params={params}
                      activeView={v}
                      onChangeView={() => {}}
                      options={previewOptions}
                      onChangeOptions={() => {}}
                      titleBlock={titleBlock}
                      materialGrade={materialGrade}
                      surfaceFinish={surfaceFinish}
                      tolerances={tolerances}
                      notes={notes}
                      validationIssues={validationIssues}
                      compactToolbar
                      hideToolbar
                      hideTitleBlock
                    />
                  ))}
                </div>
              ) : (
                <div className="flex-1 min-h-[280px]">
                  <Drawing2DCanvas
                    productId={productId}
                    params={params}
                    activeView={viewChoice}
                    onChangeView={() => {}}
                    options={previewOptions}
                    onChangeOptions={() => {}}
                    titleBlock={titleBlock}
                    materialGrade={materialGrade}
                    surfaceFinish={surfaceFinish}
                    tolerances={tolerances}
                    notes={notes}
                    validationIssues={validationIssues}
                    compactToolbar
                    hideToolbar
                    hideTitleBlock
                    svgRefOut={previewSvgRef}
                  />
                </div>
              )}
              {includeNotes && (
                <div className="border-t border-slate-300 px-2 py-1 text-[9.5px] font-mono text-slate-700">
                  <strong>NOTES:</strong> {notes.filter(Boolean).slice(0, 2).join(' | ')}
                </div>
              )}
              {includeTitleBlock && (
                <div className="border-t-2 border-slate-800 grid grid-cols-4 divide-x divide-slate-400 text-[9.5px] pt-1">
                  <div className="p-1.5">
                    <div className="font-bold text-[#1E3A5F]">DEEPIKA ENGINEERING</div>
                    <div className="font-semibold">{titleBlock.productName}</div>
                  </div>
                  <div className="p-1.5 font-mono">
                    <div>DWG: {titleBlock.drawingNumber}</div>
                    <div>
                      REV {titleBlock.drawingRevision} ({titleBlock.status})
                    </div>
                  </div>
                  <div className="p-1.5">
                    <div>MAT: {materialGrade}</div>
                    <div>FIN: {surfaceFinish}</div>
                  </div>
                  <div className="p-1.5 font-mono">
                    <div>WT: {weightSummary.unitWeightKg.toFixed(4)} kg (THEOR.)</div>
                    <div>
                      {paperSize} | {titleBlock.units} | {titleBlock.drawingDate}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
