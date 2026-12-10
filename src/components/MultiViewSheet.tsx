import React from 'react';
import { Printer, Ruler, Crosshair, Grid3x3, Scissors } from 'lucide-react';
import {
  Drawing2DOptions,
  MaterialGradeId,
  ProductId,
  ProductParams,
  SurfaceFinishId,
  TitleBlockMetadata,
  TolerancesConfig,
  ValidationIssue,
  WeightSummary,
} from '../types/engineering';
import { Drawing2DCanvas } from './Drawing2DCanvas';

interface MultiViewSheetProps {
  productId: ProductId;
  params: ProductParams;
  options: Drawing2DOptions;
  onChangeOptions: (next: Partial<Drawing2DOptions>) => void;
  titleBlock: TitleBlockMetadata;
  materialGrade: MaterialGradeId;
  surfaceFinish: SurfaceFinishId;
  tolerances: TolerancesConfig;
  notes: string[];
  validationIssues: ValidationIssue[];
  weightSummary: WeightSummary;
  onOpenPrintPreview: () => void;
}

export const MultiViewSheet: React.FC<MultiViewSheetProps> = ({
  productId,
  params,
  options,
  onChangeOptions,
  titleBlock,
  materialGrade,
  surfaceFinish,
  tolerances,
  notes,
  validationIssues,
  weightSummary,
  onOpenPrintPreview,
}) => {
  const sheetOptions: Drawing2DOptions = {
    ...options,
    lightPaperBackground: true,
    showAnnotations: false,
  };

  return (
    <div className="flex flex-col h-full bg-slate-200 dark:bg-[#0d141e] p-2 sm:p-4 overflow-auto">
      <div className="mx-auto w-full max-w-[1240px] bg-white text-slate-900 border-2 border-slate-800 shadow-lg rounded-sm flex flex-col">
        {/* Sheet Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-800 bg-slate-50 text-[10px]">
          <div className="flex items-center gap-3">
            <span className="font-bold tracking-wider text-[#1E3A5F]">
              DEEPIKA ENGINEERING — MULTI-VIEW ENGINEERING SHEET
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-semibold">
              PROTOTYPE — NOT FOR MANUFACTURE
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-slate-600">
              PROJECTION: 1ST ANGLE (SCHEMATIC / NOT TO SCALE)
            </span>
            <div className="flex items-center gap-1 no-print">
              <button
                type="button"
                title="Toggle Dimensions"
                onClick={() => onChangeOptions({ showDimensions: !options.showDimensions })}
                className={`p-1 rounded cursor-pointer ${
                  options.showDimensions ? 'bg-teal-600/20 text-teal-800' : 'text-slate-400'
                }`}
              >
                <Ruler className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Toggle Centerlines"
                onClick={() => onChangeOptions({ showCenterlines: !options.showCenterlines })}
                className={`p-1 rounded cursor-pointer ${
                  options.showCenterlines ? 'bg-teal-600/20 text-teal-800' : 'text-slate-400'
                }`}
              >
                <Crosshair className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Toggle Grid"
                onClick={() => onChangeOptions({ showGrid: !options.showGrid })}
                className={`p-1 rounded cursor-pointer ${
                  options.showGrid ? 'bg-teal-600/20 text-teal-800' : 'text-slate-400'
                }`}
              >
                <Grid3x3 className="w-3 h-3" />
              </button>
              <button
                type="button"
                title="Toggle Threads"
                onClick={() => onChangeOptions({ showThreads: !options.showThreads })}
                className={`p-1 rounded cursor-pointer ${
                  options.showThreads ? 'bg-teal-600/20 text-teal-800' : 'text-slate-400'
                }`}
              >
                <Scissors className="w-3 h-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenPrintPreview}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#1E3A5F] text-white font-medium hover:bg-[#162d4b] cursor-pointer no-print"
            >
              <Printer className="w-3 h-3" />
              Print / Export Sheet
            </button>
          </div>
        </div>

        {/* 2x2 Orthographic + Isometric Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-300">
          <div className="h-[300px] sm:h-[340px] p-1.5 border-b border-slate-300">
            <Drawing2DCanvas
              productId={productId}
              params={params}
              activeView="front"
              onChangeView={() => {}}
              options={sheetOptions}
              onChangeOptions={onChangeOptions}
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
          </div>
          <div className="h-[300px] sm:h-[340px] p-1.5 border-b border-slate-300">
            <Drawing2DCanvas
              productId={productId}
              params={params}
              activeView="side"
              onChangeView={() => {}}
              options={sheetOptions}
              onChangeOptions={onChangeOptions}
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
          </div>
          <div className="h-[260px] sm:h-[290px] p-1.5">
            <Drawing2DCanvas
              productId={productId}
              params={params}
              activeView="top"
              onChangeView={() => {}}
              options={sheetOptions}
              onChangeOptions={onChangeOptions}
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
          </div>
          <div className="h-[260px] sm:h-[290px] p-1.5">
            <Drawing2DCanvas
              productId={productId}
              params={params}
              activeView="isometric"
              onChangeView={() => {}}
              options={sheetOptions}
              onChangeOptions={onChangeOptions}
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
          </div>
        </div>

        {/* Notes + Formal Title Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 border-t-2 border-slate-800 text-[10px]">
          {/* Engineering Notes & Tolerances */}
          <div className="lg:col-span-5 p-2.5 border-b lg:border-b-0 lg:border-r border-slate-800 space-y-1">
            <div className="font-bold uppercase tracking-wider text-slate-700">
              Provisional Engineering Notes & Tolerances
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-slate-700 font-mono text-[9.5px]">
              {notes.filter(Boolean).map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
            <div className="pt-1 border-t border-slate-200 font-mono text-[9.5px] text-slate-600 grid grid-cols-2 gap-x-2">
              <span>Dia Tol: {tolerances.diameterTol}</span>
              <span>Len Tol: {tolerances.lengthTol}</span>
              <span>Width Tol: {tolerances.widthTol}</span>
              <span>Thread: {tolerances.threadSpec}</span>
            </div>
          </div>

          {/* Title Block Grid */}
          <div className="lg:col-span-7 grid grid-cols-4 divide-x divide-y divide-slate-400">
            <div className="col-span-2 p-2">
              <div className="text-[9px] text-slate-500 uppercase">Company</div>
              <div className="text-sm font-extrabold tracking-wide text-[#1E3A5F]">
                DEEPIKA ENGINEERING
              </div>
              <div className="text-[9px] text-amber-700 font-semibold mt-0.5">
                PROTOTYPE — NOT FOR MANUFACTURE
              </div>
            </div>
            <div className="p-2">
              <div className="text-[9px] text-slate-500 uppercase">Drawing No.</div>
              <div className="font-mono font-bold text-xs">{titleBlock.drawingNumber}</div>
              <div className="text-[9px] text-slate-500 mt-0.5">
                Cust Ref: {titleBlock.customerReference || '—'}
              </div>
            </div>
            <div className="p-2">
              <div className="text-[9px] text-slate-500 uppercase">Rev / Status</div>
              <div className="font-mono font-bold text-xs">
                REV {titleBlock.drawingRevision} — {titleBlock.status}
              </div>
              <div className="text-[9px] text-slate-500 mt-0.5">
                Sheet {titleBlock.sheetNumber}
              </div>
            </div>

            <div className="col-span-2 p-2">
              <div className="text-[9px] text-slate-500 uppercase">Product Description</div>
              <div className="font-bold text-xs">{titleBlock.productName}</div>
              <div className="text-[9px] text-slate-500 font-mono">
                Cust Part: {titleBlock.customerPartNumber || '—'} | Qty: {params.quantity} pcs
              </div>
            </div>
            <div className="p-2">
              <div className="text-[9px] text-slate-500 uppercase">Material / Finish</div>
              <div className="font-semibold">{materialGrade}</div>
              <div className="text-[9px] text-slate-600">{surfaceFinish}</div>
            </div>
            <div className="p-2">
              <div className="text-[9px] text-slate-500 uppercase">Est. Unit Weight</div>
              <div className="font-mono font-bold">{weightSummary.unitWeightKg.toFixed(4)} kg</div>
              <div className="text-[8.5px] text-slate-500">THEORETICAL ESTIMATE</div>
            </div>

            <div className="p-1.5">
              <span className="text-[8.5px] text-slate-500 block">DRAWN BY</span>
              <span className="font-medium">{titleBlock.drawnBy || '—'}</span>
            </div>
            <div className="p-1.5">
              <span className="text-[8.5px] text-slate-500 block">CHECKED BY</span>
              <span className="font-medium">{titleBlock.checkedBy || '—'}</span>
            </div>
            <div className="p-1.5">
              <span className="text-[8.5px] text-slate-500 block">APPROVED BY</span>
              <span className="font-medium">{titleBlock.approvedBy || '—'}</span>
            </div>
            <div className="p-1.5">
              <span className="text-[8.5px] text-slate-500 block">UNITS / DATE</span>
              <span className="font-mono">
                {titleBlock.units} | {titleBlock.drawingDate}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
