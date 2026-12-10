import React, { useState } from 'react';
import {
  RotateCcw,
  Lock,
  ChevronDown,
  ChevronRight,
  Calculator,
  Database,
  FileJson,
  Copy,
  Check,
  AlertCircle,
  Sliders,
  Layers,
  Palette,
  FileText,
} from 'lucide-react';
import {
  AccessoriesConfig,
  CostEstimationConfig,
  MaterialGradeId,
  NutType,
  ProductId,
  ProductParams,
  SurfaceFinishId,
  TitleBlockMetadata,
  TolerancesConfig,
  ValidationIssue,
  WeightSummary,
} from '../types/engineering';
import {
  MATERIALS,
  PIPE_NB_OPTIONS,
  SURFACE_FINISHES,
  suggestCoarsePitch,
} from '../engine/materials';
import { getTemplateMeta } from '../engine/templates';
import { NumericInput } from './NumericInput';

interface RightInspectorProps {
  productId: ProductId;
  params: ProductParams;
  onChangeParams: (patch: Partial<ProductParams>) => void;
  onResetDefaults: () => void;
  materialGrade: MaterialGradeId;
  onChangeMaterial: (mat: MaterialGradeId) => void;
  customDensityKgM3: number;
  onChangeDensity: (val: number) => void;
  surfaceFinish: SurfaceFinishId;
  onChangeSurfaceFinish: (fin: SurfaceFinishId) => void;
  accessories: AccessoriesConfig;
  onChangeAccessories: (patch: Partial<AccessoriesConfig>) => void;
  tolerances: TolerancesConfig;
  onChangeTolerances: (patch: Partial<TolerancesConfig>) => void;
  notes: string[];
  onChangeNotes: (next: string[]) => void;
  titleBlock: TitleBlockMetadata;
  onChangeTitleBlock: (patch: Partial<TitleBlockMetadata>) => void;
  costConfig: CostEstimationConfig;
  onChangeCostConfig: (patch: Partial<CostEstimationConfig>) => void;
  weightSummary: WeightSummary;
  validationIssues: ValidationIssue[];
  onCreateNewRevision: () => void;
}

type InspectorTab = 'params' | 'material' | 'notes' | 'cost';

export const RightInspector: React.FC<RightInspectorProps> = ({
  productId,
  params,
  onChangeParams,
  onResetDefaults,
  materialGrade,
  onChangeMaterial,
  customDensityKgM3,
  onChangeDensity,
  surfaceFinish,
  onChangeSurfaceFinish,
  accessories,
  onChangeAccessories,
  tolerances,
  onChangeTolerances,
  notes,
  onChangeNotes,
  titleBlock,
  onChangeTitleBlock,
  costConfig,
  onChangeCostConfig,
  weightSummary,
  validationIssues,
  onCreateNewRevision,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('params');
  const [erpOpen, setErpOpen] = useState(false);
  const [quotationPayload, setQuotationPayload] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const tpl = getTemplateMeta(productId);
  const isApprovedLocked = titleBlock.status === 'APPROVED';

  const errorFor = (field: string): string | undefined =>
    validationIssues.find((i) => i.field === field && i.severity === 'error')?.message;

  const handleDiameterChange = (nextD: number) => {
    const suggested = suggestCoarsePitch(nextD || 12);
    onChangeParams({ diameter: nextD, threadPitch: suggested });
  };

  // Cost Calculations
  const qty = Math.max(1, Math.round(params.quantity || 1));
  const rawMaterialUnit = weightSummary.unitWeightKg * costConfig.materialRatePerKg;
  const processingUnit =
    costConfig.cuttingCostPerUnit +
    costConfig.threadingCostPerUnit +
    costConfig.bendingCostPerUnit +
    costConfig.surfaceFinishCostPerUnit +
    costConfig.accessoryCostPerUnit +
    costConfig.otherProcessingCostPerUnit;
  const totalUnitCost = rawMaterialUnit + processingUnit;
  const markupFactor = 1 + (costConfig.markupPercent || 0) / 100;
  const sellingRateUnit = totalUnitCost * markupFactor;
  const grossMarginPercent =
    sellingRateUnit > 0 ? ((sellingRateUnit - totalUnitCost) / sellingRateUnit) * 100 : 0;
  const totalQuotationValue = sellingRateUnit * qty;

  const handlePrepareQuotation = () => {
    const payload = {
      prototypeDisclaimer:
        'PROTOTYPE PAYLOAD — STANDALONE DEMO ONLY. NOT TRANSMITTED TO ERP SERVER.',
      destinationModule: 'ERP / Quotation',
      productType: tpl.name,
      templateId: productId,
      templateVersion: '1.0-prototype',
      drawingNumber: titleBlock.drawingNumber,
      drawingRevision: titleBlock.drawingRevision,
      drawingStatus: titleBlock.status,
      materialGrade,
      provisionalDensityKgM3: customDensityKgM3,
      surfaceFinish,
      quantity: qty,
      theoreticalWeight: {
        developedLengthMm: weightSummary.developedLengthMm,
        unitWeightKg: Number(weightSummary.unitWeightKg.toFixed(4)),
        accessoriesUnitWeightKg: Number(weightSummary.accessoriesUnitWeightKg.toFixed(4)),
        totalWeightKg: Number(weightSummary.totalWithAccessoriesWeightKg.toFixed(3)),
      },
      parameters: params,
      costEstimate: {
        estimatedUnitCostINR: Number(totalUnitCost.toFixed(2)),
        markupPercent: costConfig.markupPercent,
        grossMarginPercent: Number(grossMarginPercent.toFixed(2)),
        recommendedSellingRateINR: Number(sellingRateUnit.toFixed(2)),
        totalQuotationValueINR: Number(totalQuotationValue.toFixed(2)),
      },
      generatedAt: new Date().toISOString(),
    };
    setQuotationPayload(JSON.stringify(payload, null, 2));
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#131c28] text-slate-900 dark:text-slate-100">
      {/* Inspector Section Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-200 dark:border-[#263344] text-[11px] font-medium">
        <button
          type="button"
          onClick={() => setActiveTab('params')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer ${
            activeTab === 'params'
              ? 'border-[#0D9488] text-[#1E3A5F] dark:text-teal-300 bg-slate-50 dark:bg-slate-800/40'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Dims</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('material')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer ${
            activeTab === 'material'
              ? 'border-[#0D9488] text-[#1E3A5F] dark:text-teal-300 bg-slate-50 dark:bg-slate-800/40'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Mat / Assm</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer ${
            activeTab === 'notes'
              ? 'border-[#0D9488] text-[#1E3A5F] dark:text-teal-300 bg-slate-50 dark:bg-slate-800/40'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Title / Tol</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cost')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer ${
            activeTab === 'cost'
              ? 'border-[#0D9488] text-[#1E3A5F] dark:text-teal-300 bg-slate-50 dark:bg-slate-800/40'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>Cost / ERP</span>
        </button>
      </div>

      {/* Approved Snapshot Lock Banner */}
      {isApprovedLocked && (
        <div className="px-3 py-2 bg-amber-500/15 border-b border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Approved revision is immutable.</span>
          </div>
          <button
            type="button"
            onClick={onCreateNewRevision}
            className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-semibold hover:bg-amber-700 cursor-pointer shrink-0"
          >
            New Revision
          </button>
        </div>
      )}

      {/* Validation Summary Banner */}
      {validationIssues.length > 0 && (
        <div className="px-3 py-2 bg-red-500/10 border-b border-red-500/30 text-[11px] text-red-700 dark:text-red-300 space-y-0.5">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {validationIssues.filter((i) => i.severity === 'error').length} Validation Issue(s)
            </span>
          </div>
          {validationIssues.slice(0, 2).map((iss, idx) => (
            <div key={idx} className="text-[10px] pl-5">
              • {iss.message}
            </div>
          ))}
        </div>
      )}

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {activeTab === 'params' && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                  {tpl.name}
                </h2>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  All values in millimetres (MM). Live updates active.
                </p>
              </div>
              <button
                type="button"
                disabled={isApprovedLocked}
                onClick={onResetDefaults}
                className="flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[10px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                title="Reset Parameters to Template Defaults"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            {tpl.implementedLevel === 'preview' && (
              <div className="p-2 rounded border border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-800 dark:text-amber-200">
                <strong>Preview-Only Template:</strong> Schematic representation only. Full manufacturing geometry is implemented for Round U-Bolt, Square U-Bolt, J-Bolt, L-Bolt, Pipe Clamp, Eye Bolt, Threaded Rod, Stud Bolt, Hex Nut, and Flat Washer.
              </div>
            )}

            {/* PRODUCT-SPECIFIC PARAMETER FORMS */}
            {productId === 'round-u-bolt' && (
              <div className="space-y-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    Pipe Nominal Bore (Quick Fill)
                  </label>
                  <select
                    disabled={isApprovedLocked}
                    value={params.pipeNominalBore}
                    onChange={(e) => {
                      const opt = PIPE_NB_OPTIONS.find((o) => o.label === e.target.value);
                      if (opt && opt.odMm > 0) {
                        const w = Math.round((opt.odMm + 3.9) * 10) / 10;
                        onChangeParams({
                          pipeNominalBore: opt.label,
                          insideWidth: w,
                          bendRadius: w / 2,
                        });
                      } else {
                        onChangeParams({ pipeNominalBore: e.target.value });
                      }
                    }}
                    className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1.5 text-xs"
                  >
                    {PIPE_NB_OPTIONS.map((o) => (
                      <option key={o.label} value={o.label}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Bar Diameter (d)"
                    value={params.diameter}
                    onChange={handleDiameterChange}
                    step={1}
                    min={1}
                    disabled={isApprovedLocked}
                    error={errorFor('diameter')}
                  />
                  <NumericInput
                    label="Thread Pitch (P)"
                    value={params.threadPitch}
                    onChange={(v) => onChangeParams({ threadPitch: v })}
                    step={0.25}
                    min={0.5}
                    disabled={isApprovedLocked}
                    error={errorFor('threadPitch')}
                  />
                </div>

                <NumericInput
                  label="Inside Width (W)"
                  hint={`R = ${(params.insideWidth / 2).toFixed(1)} mm`}
                  value={params.insideWidth}
                  onChange={(w) =>
                    onChangeParams({
                      insideWidth: w,
                      bendRadius: w / 2,
                      pipeNominalBore: 'Custom',
                    })
                  }
                  step={1}
                  min={1}
                  disabled={isApprovedLocked}
                  error={errorFor('insideWidth')}
                />

                {/* Derived width clarification card */}
                <div className="p-2 rounded bg-slate-50 dark:bg-[#0f1722] border border-slate-200 dark:border-slate-700/80 text-[10px] space-y-0.5 font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Inside Bend Radius (R = W/2):</span>
                    <span className="font-semibold">{(params.insideWidth / 2).toFixed(1)} mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Centerline Spacing (W + d):</span>
                    <span className="font-semibold">
                      {(params.insideWidth + params.diameter).toFixed(1)} mm
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Outside Width (W + 2d):</span>
                    <span className="font-semibold">
                      {(params.insideWidth + 2 * params.diameter).toFixed(1)} mm
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Derived Straight Leg (L):</span>
                    <span className="font-semibold text-teal-700 dark:text-teal-300">
                      {Math.max(
                        0,
                        params.overallHeight - (params.insideWidth / 2 + params.diameter)
                      ).toFixed(1)}{' '}
                      mm
                    </span>
                  </div>
                </div>

                <NumericInput
                  label="Overall Height (H)"
                  value={params.overallHeight}
                  onChange={(v) => onChangeParams({ overallHeight: v })}
                  step={2}
                  min={10}
                  disabled={isApprovedLocked}
                  error={errorFor('overallHeight')}
                />

                {/* Symmetric Thread Control */}
                <div className="pt-1 border-t border-slate-200 dark:border-slate-700/70">
                  <label className="flex items-center justify-between text-[11px] font-medium mb-2 cursor-pointer">
                    <span>Symmetric Leg Threads (T1 = T2)</span>
                    <input
                      type="checkbox"
                      disabled={isApprovedLocked}
                      checked={params.symmetricThreads}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        onChangeParams({
                          symmetricThreads: checked,
                          rightThreadLength: checked
                            ? params.leftThreadLength
                            : params.rightThreadLength,
                        });
                      }}
                      className="rounded accent-[#0D9488]"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <NumericInput
                      label="Left Thread (T1)"
                      value={params.leftThreadLength}
                      onChange={(v) =>
                        onChangeParams(
                          params.symmetricThreads
                            ? { leftThreadLength: v, rightThreadLength: v }
                            : { leftThreadLength: v }
                        )
                      }
                      step={2}
                      min={0}
                      disabled={isApprovedLocked}
                      error={errorFor('leftThreadLength')}
                    />
                    <NumericInput
                      label="Right Thread (T2)"
                      value={params.rightThreadLength}
                      onChange={(v) =>
                        onChangeParams(
                          params.symmetricThreads
                            ? { leftThreadLength: v, rightThreadLength: v }
                            : { rightThreadLength: v }
                        )
                      }
                      step={2}
                      min={0}
                      disabled={isApprovedLocked}
                      error={errorFor('rightThreadLength')}
                    />
                  </div>
                </div>
              </div>
            )}

            {productId === 'square-u-bolt' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Bar Diameter (d)"
                    value={params.diameter}
                    onChange={handleDiameterChange}
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('diameter')}
                  />
                  <NumericInput
                    label="Thread Pitch (P)"
                    value={params.threadPitch}
                    onChange={(v) => onChangeParams({ threadPitch: v })}
                    step={0.25}
                    disabled={isApprovedLocked}
                    error={errorFor('threadPitch')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Inside Width (W)"
                    value={params.insideWidth}
                    onChange={(v) => onChangeParams({ insideWidth: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('insideWidth')}
                  />
                  <NumericInput
                    label="Overall Height (H)"
                    value={params.overallHeight}
                    onChange={(v) => onChangeParams({ overallHeight: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('overallHeight')}
                  />
                </div>
                <NumericInput
                  label="Corner Inside Bend Radius (R)"
                  hint={`Max ${(params.insideWidth / 2).toFixed(1)} mm`}
                  value={params.bendRadius}
                  onChange={(v) => onChangeParams({ bendRadius: v })}
                  step={1}
                  min={0}
                  disabled={isApprovedLocked}
                  error={errorFor('bendRadius')}
                />
                <label className="flex items-center justify-between text-[11px] font-medium cursor-pointer">
                  <span>Symmetric Leg Threads (T1 = T2)</span>
                  <input
                    type="checkbox"
                    disabled={isApprovedLocked}
                    checked={params.symmetricThreads}
                    onChange={(e) =>
                      onChangeParams({
                        symmetricThreads: e.target.checked,
                        rightThreadLength: e.target.checked
                          ? params.leftThreadLength
                          : params.rightThreadLength,
                      })
                    }
                    className="rounded accent-[#0D9488]"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Left Thread (T1)"
                    value={params.leftThreadLength}
                    onChange={(v) =>
                      onChangeParams(
                        params.symmetricThreads
                          ? { leftThreadLength: v, rightThreadLength: v }
                          : { leftThreadLength: v }
                      )
                    }
                    step={2}
                    min={0}
                    disabled={isApprovedLocked}
                    error={errorFor('leftThreadLength')}
                  />
                  <NumericInput
                    label="Right Thread (T2)"
                    value={params.rightThreadLength}
                    onChange={(v) =>
                      onChangeParams(
                        params.symmetricThreads
                          ? { leftThreadLength: v, rightThreadLength: v }
                          : { rightThreadLength: v }
                      )
                    }
                    step={2}
                    min={0}
                    disabled={isApprovedLocked}
                    error={errorFor('rightThreadLength')}
                  />
                </div>
              </div>
            )}

            {productId === 'j-bolt' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Bar Diameter (d)"
                    value={params.diameter}
                    onChange={(d) => {
                      const pitch = suggestCoarsePitch(d || 20);
                      const straight = Math.max(10, params.overallLength - (params.hookInsideRadius + d));
                      onChangeParams({ diameter: d, threadPitch: pitch, straightShankLength: straight });
                    }}
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('diameter')}
                  />
                  <NumericInput
                    label="Thread Pitch (P)"
                    value={params.threadPitch}
                    onChange={(v) => onChangeParams({ threadPitch: v })}
                    step={0.25}
                    disabled={isApprovedLocked}
                    error={errorFor('threadPitch')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Overall Length (L)"
                    value={params.overallLength}
                    onChange={(L) =>
                      onChangeParams({
                        overallLength: L,
                        straightShankLength: Math.max(
                          0,
                          L - (params.hookInsideRadius + params.diameter)
                        ),
                      })
                    }
                    step={5}
                    disabled={isApprovedLocked}
                    error={errorFor('overallLength')}
                  />
                  <NumericInput
                    label="Straight Shank (Ls)"
                    value={params.straightShankLength}
                    onChange={(Ls) =>
                      onChangeParams({
                        straightShankLength: Ls,
                        overallLength: Ls + params.hookInsideRadius + params.diameter,
                      })
                    }
                    step={5}
                    disabled={isApprovedLocked}
                    error={errorFor('straightShankLength')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Hook Inside Radius (Rh)"
                    value={params.hookInsideRadius}
                    onChange={(rh) =>
                      onChangeParams({
                        hookInsideRadius: rh,
                        hookOpening: Math.max(params.hookOpening, rh * 2),
                        straightShankLength: Math.max(
                          0,
                          params.overallLength - (rh + params.diameter)
                        ),
                      })
                    }
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('hookInsideRadius')}
                  />
                  <NumericInput
                    label="Hook Opening (G)"
                    value={params.hookOpening}
                    onChange={(v) => onChangeParams({ hookOpening: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('hookOpening')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Hook Return Length"
                    value={params.hookReturnLength}
                    onChange={(v) => onChangeParams({ hookReturnLength: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('hookReturnLength')}
                  />
                  <NumericInput
                    label="Thread Length (T)"
                    value={params.threadLength}
                    onChange={(v) => onChangeParams({ threadLength: v })}
                    step={5}
                    min={0}
                    disabled={isApprovedLocked}
                    error={errorFor('threadLength')}
                  />
                </div>
              </div>
            )}

            {productId === 'l-bolt' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Bar Diameter (d)"
                    value={params.diameter}
                    onChange={handleDiameterChange}
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('diameter')}
                  />
                  <NumericInput
                    label="Thread Pitch (P)"
                    value={params.threadPitch}
                    onChange={(v) => onChangeParams({ threadPitch: v })}
                    step={0.25}
                    disabled={isApprovedLocked}
                    error={errorFor('threadPitch')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Vertical Leg (Lv)"
                    value={params.verticalLegLength}
                    onChange={(v) => onChangeParams({ verticalLegLength: v })}
                    step={5}
                    disabled={isApprovedLocked}
                    error={errorFor('verticalLegLength')}
                  />
                  <NumericInput
                    label="Horizontal Leg (Lh)"
                    value={params.horizontalLegLength}
                    onChange={(v) => onChangeParams({ horizontalLegLength: v })}
                    step={5}
                    disabled={isApprovedLocked}
                    error={errorFor('horizontalLegLength')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Bend Angle (θ)"
                    unit="deg"
                    value={params.bendAngle}
                    onChange={(v) => onChangeParams({ bendAngle: v })}
                    step={5}
                    min={15}
                    max={165}
                    disabled={isApprovedLocked}
                    error={errorFor('bendAngle')}
                  />
                  <NumericInput
                    label="Inside Bend Radius (R)"
                    value={params.bendRadius}
                    onChange={(v) => onChangeParams({ bendRadius: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('bendRadius')}
                  />
                </div>
                <NumericInput
                  label="Thread Length (T)"
                  value={params.threadLength}
                  onChange={(v) => onChangeParams({ threadLength: v })}
                  step={5}
                  min={0}
                  disabled={isApprovedLocked}
                  error={errorFor('threadLength')}
                />
              </div>
            )}

            {productId === 'pipe-clamp' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Pipe OD"
                    value={params.pipeOutsideDiameter}
                    onChange={(od) =>
                      onChangeParams({
                        pipeOutsideDiameter: od,
                        clampInsideDiameter: Math.max(params.clampInsideDiameter, od + 1),
                      })
                    }
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('pipeOutsideDiameter')}
                  />
                  <NumericInput
                    label="Clamp Inside Dia (ID)"
                    value={params.clampInsideDiameter}
                    onChange={(v) => onChangeParams({ clampInsideDiameter: v })}
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('clampInsideDiameter')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Strip Width (W)"
                    value={params.stripWidth}
                    onChange={(v) => onChangeParams({ stripWidth: v })}
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('stripWidth')}
                  />
                  <NumericInput
                    label="Strip Thickness (t)"
                    value={params.stripThickness}
                    onChange={(v) => onChangeParams({ stripThickness: v })}
                    step={0.5}
                    disabled={isApprovedLocked}
                    error={errorFor('stripThickness')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Flange Length (Lf)"
                    value={params.flangeLength}
                    onChange={(v) => onChangeParams({ flangeLength: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('flangeLength')}
                  />
                  <NumericInput
                    label="Hole Diameter (Øh)"
                    value={params.mountingHoleDiameter}
                    onChange={(v) => onChangeParams({ mountingHoleDiameter: v })}
                    step={0.5}
                    disabled={isApprovedLocked}
                    error={errorFor('mountingHoleDiameter')}
                  />
                </div>
                <NumericInput
                  label="Hole Center Distance (C/C)"
                  value={params.mountingHoleCenterDist}
                  onChange={(v) => onChangeParams({ mountingHoleCenterDist: v })}
                  step={2}
                  disabled={isApprovedLocked}
                  error={errorFor('mountingHoleCenterDist')}
                />
                <div className="p-2 rounded bg-slate-50 dark:bg-[#0f1722] border border-slate-200 dark:border-slate-700/80 text-[10px] font-mono space-y-0.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Overall Clamp Width:</span>
                    <span>
                      {(
                        params.clampInsideDiameter +
                        2 * params.stripThickness +
                        2 * params.flangeLength
                      ).toFixed(1)}{' '}
                      mm
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Overall Saddle Height:</span>
                    <span>
                      {(params.clampInsideDiameter / 2 + 3 * params.stripThickness).toFixed(1)} mm
                    </span>
                  </div>
                </div>
              </div>
            )}

            {productId === 'eye-bolt' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Shank Diameter (d)"
                    value={params.diameter}
                    onChange={handleDiameterChange}
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('diameter')}
                  />
                  <NumericInput
                    label="Thread Pitch (P)"
                    value={params.threadPitch}
                    onChange={(v) => onChangeParams({ threadPitch: v })}
                    step={0.25}
                    disabled={isApprovedLocked}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Eye Inside Dia (ID)"
                    value={params.eyeInsideDiameter}
                    onChange={(v) => onChangeParams({ eyeInsideDiameter: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('eyeInsideDiameter')}
                  />
                  <NumericInput
                    label="Eye Outside Dia (OD)"
                    value={params.eyeOutsideDiameter}
                    onChange={(v) => onChangeParams({ eyeOutsideDiameter: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('eyeOutsideDiameter')}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Shank Length"
                    value={params.shankLength}
                    onChange={(v) => onChangeParams({ shankLength: v })}
                    step={5}
                    disabled={isApprovedLocked}
                    error={errorFor('shankLength')}
                  />
                  <NumericInput
                    label="Thread Length"
                    value={params.threadLength}
                    onChange={(v) => onChangeParams({ threadLength: v })}
                    step={5}
                    disabled={isApprovedLocked}
                    error={errorFor('threadLength')}
                  />
                </div>
              </div>
            )}

            {productId === 'threaded-rod' && (
              <div className="space-y-2.5">
                <NumericInput
                  label="Nominal Diameter (d)"
                  value={params.diameter}
                  onChange={handleDiameterChange}
                  step={1}
                  disabled={isApprovedLocked}
                  error={errorFor('diameter')}
                />
                <NumericInput
                  label="Overall Length (L)"
                  value={params.overallLength}
                  onChange={(v) => onChangeParams({ overallLength: v })}
                  step={10}
                  disabled={isApprovedLocked}
                  error={errorFor('overallLength')}
                />
                <NumericInput
                  label="Thread Pitch (P)"
                  value={params.threadPitch}
                  onChange={(v) => onChangeParams({ threadPitch: v })}
                  step={0.25}
                  disabled={isApprovedLocked}
                  error={errorFor('threadPitch')}
                />
              </div>
            )}

            {productId === 'stud-bolt' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="Diameter (d)"
                    value={params.diameter}
                    onChange={handleDiameterChange}
                    step={1}
                    disabled={isApprovedLocked}
                    error={errorFor('diameter')}
                  />
                  <NumericInput
                    label="Thread Pitch (P)"
                    value={params.threadPitch}
                    onChange={(v) => onChangeParams({ threadPitch: v })}
                    step={0.25}
                    disabled={isApprovedLocked}
                  />
                </div>
                <NumericInput
                  label="Overall Length (L)"
                  value={params.overallLength}
                  onChange={(v) => onChangeParams({ overallLength: v })}
                  step={5}
                  disabled={isApprovedLocked}
                  error={errorFor('overallLength')}
                />
                <div className="grid grid-cols-2 gap-2">
                  <NumericInput
                    label="End A Thread (Ta)"
                    value={params.threadLengthA}
                    onChange={(v) => onChangeParams({ threadLengthA: v })}
                    step={2}
                    disabled={isApprovedLocked}
                    error={errorFor('threadLengthA')}
                  />
                  <NumericInput
                    label="End B Thread (Tb)"
                    value={params.threadLengthB}
                    onChange={(v) => onChangeParams({ threadLengthB: v })}
                    step={2}
                    disabled={isApprovedLocked}
                  />
                </div>
              </div>
            )}

            {productId === 'hex-nut' && (
              <div className="space-y-2.5">
                <NumericInput
                  label="Nominal Thread Dia (M)"
                  value={params.diameter}
                  onChange={handleDiameterChange}
                  step={1}
                  disabled={isApprovedLocked}
                  error={errorFor('diameter')}
                />
                <NumericInput
                  label="Across Flats (AF)"
                  value={params.acrossFlats}
                  onChange={(v) => onChangeParams({ acrossFlats: v })}
                  step={1}
                  disabled={isApprovedLocked}
                  error={errorFor('acrossFlats')}
                />
                <NumericInput
                  label="Nut Thickness (m)"
                  value={params.nutThickness}
                  onChange={(v) => onChangeParams({ nutThickness: v })}
                  step={0.5}
                  disabled={isApprovedLocked}
                  error={errorFor('nutThickness')}
                />
              </div>
            )}

            {productId === 'flat-washer' && (
              <div className="space-y-2.5">
                <NumericInput
                  label="Inside Diameter (ID)"
                  value={params.washerInsideDiameter}
                  onChange={(v) => onChangeParams({ washerInsideDiameter: v })}
                  step={0.5}
                  disabled={isApprovedLocked}
                  error={errorFor('washerInsideDiameter')}
                />
                <NumericInput
                  label="Outside Diameter (OD)"
                  value={params.washerOutsideDiameter}
                  onChange={(v) => onChangeParams({ washerOutsideDiameter: v })}
                  step={1}
                  disabled={isApprovedLocked}
                  error={errorFor('washerOutsideDiameter')}
                />
                <NumericInput
                  label="Thickness (t)"
                  value={params.washerThickness}
                  onChange={(v) => onChangeParams({ washerThickness: v })}
                  step={0.5}
                  disabled={isApprovedLocked}
                  error={errorFor('washerThickness')}
                />
              </div>
            )}

            {tpl.implementedLevel === 'preview' && (
              <div className="space-y-2.5">
                {productId === 'two-hole-clamp' || productId === 'pipe-hanger' ? (
                  <>
                    <NumericInput
                      label="Pipe OD"
                      value={params.pipeOutsideDiameter}
                      onChange={(v) =>
                        onChangeParams({ pipeOutsideDiameter: v, clampInsideDiameter: v + 1 })
                      }
                      step={2}
                      disabled={isApprovedLocked}
                    />
                    <NumericInput
                      label="Strip Width"
                      value={params.stripWidth}
                      onChange={(v) => onChangeParams({ stripWidth: v })}
                      step={1}
                      disabled={isApprovedLocked}
                    />
                    <NumericInput
                      label="Strip Thickness"
                      value={params.stripThickness}
                      onChange={(v) => onChangeParams({ stripThickness: v })}
                      step={0.5}
                      disabled={isApprovedLocked}
                    />
                  </>
                ) : (
                  <>
                    <NumericInput
                      label="Bar Diameter (d)"
                      value={params.diameter}
                      onChange={handleDiameterChange}
                      step={1}
                      disabled={isApprovedLocked}
                    />
                    <NumericInput
                      label="Overall Length (L)"
                      value={params.overallLength}
                      onChange={(v) => onChangeParams({ overallLength: v })}
                      step={10}
                      disabled={isApprovedLocked}
                    />
                  </>
                )}
              </div>
            )}

            {/* Quantity */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700/70">
              <NumericInput
                label="Order / Batch Quantity"
                unit="pcs"
                value={params.quantity}
                onChange={(v) => onChangeParams({ quantity: Math.max(1, Math.round(v || 1)) })}
                step={10}
                min={1}
                disabled={isApprovedLocked}
                error={errorFor('quantity')}
              />
            </div>

            {/* Live Theoretical Weight Summary Card */}
            <div className="p-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f1722] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Theoretical Weight
                </span>
                <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[9px] font-semibold">
                  THEORETICAL ESTIMATE
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] pt-1 font-mono">
                <span className="text-slate-500">Developed Len:</span>
                <span className="text-right font-semibold">
                  {weightSummary.developedLengthMm !== null
                    ? `${weightSummary.developedLengthMm.toFixed(1)} mm`
                    : 'N/A'}
                </span>
                <span className="text-slate-500">Unit Vol:</span>
                <span className="text-right font-semibold">
                  {(weightSummary.unitVolumeMm3 / 1000).toFixed(2)} cm³
                </span>
                <span className="text-slate-500">Unit Weight:</span>
                <span className="text-right font-semibold text-[#1E3A5F] dark:text-sky-300">
                  {weightSummary.unitWeightKg.toFixed(4)} kg
                </span>
                {weightSummary.accessoriesUnitWeightKg > 0 && (
                  <>
                    <span className="text-slate-500">Acc. / Unit:</span>
                    <span className="text-right">
                      +{weightSummary.accessoriesUnitWeightKg.toFixed(4)} kg
                    </span>
                  </>
                )}
                <span className="text-slate-500">Total ({qty} pcs):</span>
                <span className="text-right font-bold text-teal-700 dark:text-teal-300">
                  {weightSummary.totalWithAccessoriesWeightKg.toFixed(2)} kg
                </span>
              </div>
            </div>
          </>
        )}

        {activeTab === 'material' && (
          <div className="space-y-4">
            {/* Material Grade */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                Material & Surface Finish
              </h3>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium">Material Grade</label>
                <select
                  disabled={isApprovedLocked}
                  value={materialGrade}
                  onChange={(e) => onChangeMaterial(e.target.value as MaterialGradeId)}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1.5 text-xs"
                >
                  {Object.values(MATERIALS).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {MATERIALS[materialGrade].standardNote}
                </p>
              </div>

              <NumericInput
                label="Density (Provisional Estimate)"
                unit="kg/m³"
                value={customDensityKgM3}
                onChange={onChangeDensity}
                step={10}
                min={100}
                disabled={isApprovedLocked}
                error={errorFor('customDensityKgM3')}
              />

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium">Surface Finish</label>
                <select
                  disabled={isApprovedLocked}
                  value={surfaceFinish}
                  onChange={(e) => onChangeSurfaceFinish(e.target.value as SurfaceFinishId)}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1.5 text-xs"
                >
                  {Object.values(SURFACE_FINISHES).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {SURFACE_FINISHES[surfaceFinish].appearanceNote}. Appearance is illustrative only.
                </p>
              </div>
            </div>

            {/* Accessories Assembly */}
            {tpl.supportsAccessories ? (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700/70 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#0D9488]" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                      Nut & Washer Assembly
                    </h3>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accessories.showAssembly}
                      onChange={(e) => onChangeAccessories({ showAssembly: e.target.checked })}
                      className="accent-[#0D9488]"
                    />
                    Show
                  </label>
                </div>

                {accessories.showAssembly && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <NumericInput
                        label="Nuts / End"
                        unit="pcs"
                        value={accessories.nutsPerLeg}
                        onChange={(v) =>
                          onChangeAccessories({ nutsPerLeg: Math.max(0, Math.min(4, Math.round(v || 0))) })
                        }
                        step={1}
                        min={0}
                        max={4}
                        disabled={isApprovedLocked}
                      />
                      <NumericInput
                        label="Washers / End"
                        unit="pcs"
                        value={accessories.washersPerLeg}
                        onChange={(v) =>
                          onChangeAccessories({
                            washersPerLeg: Math.max(0, Math.min(4, Math.round(v || 0))),
                          })
                        }
                        step={1}
                        min={0}
                        max={4}
                        disabled={isApprovedLocked}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-medium">Nut Type</label>
                      <select
                        disabled={isApprovedLocked}
                        value={accessories.nutType}
                        onChange={(e) =>
                          onChangeAccessories({ nutType: e.target.value as NutType })
                        }
                        className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1.5 text-xs"
                      >
                        <option value="Hex Nut">Standard Hex Nut</option>
                        <option value="Lock Nut">Nyloc / Lock Nut</option>
                      </select>
                    </div>
                    <label className="flex items-center justify-between text-[11px] pt-1 cursor-pointer">
                      <span>Exploded Assembly View</span>
                      <input
                        type="checkbox"
                        checked={accessories.explodedView}
                        onChange={(e) => onChangeAccessories({ explodedView: e.target.checked })}
                        className="accent-[#0D9488]"
                      />
                    </label>
                    {accessories.explodedView && (
                      <NumericInput
                        label="Explode Offset"
                        value={accessories.explodeDistance}
                        onChange={(v) =>
                          onChangeAccessories({ explodeDistance: Math.max(5, Math.min(120, v || 25)) })
                        }
                        step={5}
                        min={5}
                        max={120}
                      />
                    )}
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Illustrative accessory dimensions placed only on valid threaded ends.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-700/70 text-[11px] text-slate-500">
                Nut & washer assembly is not applicable to {tpl.shortName}.
              </div>
            )}
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="space-y-4">
            {/* Title Block Metadata */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                Drawing Title Block
              </h3>
              {(
                [
                  ['Product Name', 'productName'],
                  ['Drawing Number', 'drawingNumber'],
                  ['Customer Reference', 'customerReference'],
                  ['Customer Part No.', 'customerPartNumber'],
                  ['Drawn By', 'drawnBy'],
                  ['Checked By', 'checkedBy'],
                  ['Approved By', 'approvedBy'],
                  ['Sheet', 'sheetNumber'],
                ] as Array<[string, keyof TitleBlockMetadata]>
              ).map(([label, key]) => (
                <div key={key} className="flex flex-col gap-0.5">
                  <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {label}
                  </label>
                  <input
                    type="text"
                    disabled={isApprovedLocked}
                    value={String(titleBlock[key])}
                    onChange={(e) => onChangeTitleBlock({ [key]: e.target.value })}
                    className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1 text-xs disabled:opacity-60"
                  />
                </div>
              ))}
            </div>

            {/* Editable Provisional Tolerances */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700/70 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                Provisional Tolerances
              </h3>
              <p className="text-[10px] text-amber-700 dark:text-amber-300">
                Unconfirmed placeholder tolerances — verify against customer/IS/DIN standard before production.
              </p>
              {(
                [
                  ['Diameter Tolerance', 'diameterTol'],
                  ['Length Tolerance', 'lengthTol'],
                  ['Width Tolerance', 'widthTol'],
                  ['Bend Angle Tolerance', 'bendAngleTol'],
                  ['Thread Specification', 'threadSpec'],
                ] as Array<[string, keyof TolerancesConfig]>
              ).map(([label, key]) => (
                <div key={key} className="flex flex-col gap-0.5">
                  <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {label}
                  </label>
                  <input
                    type="text"
                    disabled={isApprovedLocked}
                    value={tolerances[key]}
                    onChange={(e) => onChangeTolerances({ [key]: e.target.value })}
                    className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1 text-xs font-mono disabled:opacity-60"
                  />
                </div>
              ))}
            </div>

            {/* Editable Engineering Notes */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700/70 space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                Engineering Notes (1 per line)
              </h3>
              <textarea
                rows={5}
                disabled={isApprovedLocked}
                value={notes.join('\n')}
                onChange={(e) => onChangeNotes(e.target.value.split('\n'))}
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] p-2 text-[11px] font-mono disabled:opacity-60"
              />
            </div>
          </div>
        )}

        {activeTab === 'cost' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                Quotation Cost Estimation
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Preliminary cost estimation using theoretical material weight. Not an accounting ledger.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumericInput
                label="Material Rate"
                unit="₹/kg"
                value={costConfig.materialRatePerKg}
                onChange={(v) => onChangeCostConfig({ materialRatePerKg: Math.max(0, v || 0) })}
                step={5}
              />
              <NumericInput
                label="Cutting Cost"
                unit="₹/pc"
                value={costConfig.cuttingCostPerUnit}
                onChange={(v) => onChangeCostConfig({ cuttingCostPerUnit: Math.max(0, v || 0) })}
                step={1}
              />
              <NumericInput
                label="Threading Cost"
                unit="₹/pc"
                value={costConfig.threadingCostPerUnit}
                onChange={(v) => onChangeCostConfig({ threadingCostPerUnit: Math.max(0, v || 0) })}
                step={1}
              />
              <NumericInput
                label="Bending Cost"
                unit="₹/pc"
                value={costConfig.bendingCostPerUnit}
                onChange={(v) => onChangeCostConfig({ bendingCostPerUnit: Math.max(0, v || 0) })}
                step={1}
              />
              <NumericInput
                label="Surface Finish"
                unit="₹/pc"
                value={costConfig.surfaceFinishCostPerUnit}
                onChange={(v) =>
                  onChangeCostConfig({ surfaceFinishCostPerUnit: Math.max(0, v || 0) })
                }
                step={1}
              />
              <NumericInput
                label="Accessories"
                unit="₹/pc"
                value={costConfig.accessoryCostPerUnit}
                onChange={(v) => onChangeCostConfig({ accessoryCostPerUnit: Math.max(0, v || 0) })}
                step={1}
              />
              <NumericInput
                label="Other Processing"
                unit="₹/pc"
                value={costConfig.otherProcessingCostPerUnit}
                onChange={(v) =>
                  onChangeCostConfig({ otherProcessingCostPerUnit: Math.max(0, v || 0) })
                }
                step={1}
              />
              <NumericInput
                label="Markup on Cost"
                unit="%"
                value={costConfig.markupPercent}
                onChange={(v) => onChangeCostConfig({ markupPercent: Math.max(0, v || 0) })}
                step={1}
              />
            </div>

            <div className="p-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f1722] text-[11px] font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Raw Material / Unit:</span>
                <span>₹{rawMaterialUnit.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Processing / Unit:</span>
                <span>₹{processingUnit.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1 font-semibold">
                <span>Est. Total Unit Cost:</span>
                <span>₹{totalUnitCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Markup vs Gross Margin:</span>
                <span>
                  {costConfig.markupPercent.toFixed(1)}% markup ={' '}
                  {grossMarginPercent.toFixed(1)}% margin
                </span>
              </div>
              <div className="flex justify-between text-[#1E3A5F] dark:text-sky-300 font-bold">
                <span>Recommended Rate:</span>
                <span>₹{sellingRateUnit.toFixed(2)} / pc</span>
              </div>
              <div className="flex justify-between text-teal-700 dark:text-teal-300 font-bold border-t border-slate-200 dark:border-slate-700 pt-1">
                <span>Total Quote ({qty} pcs):</span>
                <span>₹{totalQuotationValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* Collapsible ERP Integration Concept */}
            <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden">
              <button
                type="button"
                onClick={() => setErpOpen((v) => !v)}
                className="w-full flex items-center justify-between px-2.5 py-2 bg-slate-50 dark:bg-[#0f1722] text-xs font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#0D9488]" />
                  ERP Integration Destinations
                </span>
                {erpOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              {erpOpen && (
                <div className="p-2.5 space-y-2.5 text-[11px]">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Future Deepika ERP integration targets (local prototype — no live server sync):
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {[
                      'Product Master',
                      'Inquiry',
                      'Quotation',
                      'Customer PO',
                      'Work Order',
                      'Job Card',
                      'Quality Inspection',
                    ].map((dest) => (
                      <span
                        key={dest}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px]"
                      >
                        {dest}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handlePrepareQuotation}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded bg-[#1E3A5F] hover:bg-[#162d4b] text-white text-xs font-medium cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    Prepare Quotation Data (JSON)
                  </button>

                  {quotationPayload && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>Local Quotation JSON Payload</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(quotationPayload);
                            setCopiedPayload(true);
                            setTimeout(() => setCopiedPayload(false), 1800);
                          }}
                          className="flex items-center gap-1 text-teal-600 dark:text-teal-400 font-medium cursor-pointer"
                        >
                          {copiedPayload ? (
                            <>
                              <Check className="w-3 h-3" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="max-h-44 overflow-auto p-2 rounded bg-slate-900 text-slate-200 text-[9px] font-mono">
                        {quotationPayload}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
