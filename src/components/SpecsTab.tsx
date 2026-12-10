import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  AccessoriesConfig,
  MaterialGradeId,
  ProductId,
  ProductParams,
  SurfaceFinishId,
  TitleBlockMetadata,
  TolerancesConfig,
  ValidationIssue,
  WeightSummary,
} from '../types/engineering';
import { getTemplateMeta } from '../engine/templates';
import { MATERIALS, SURFACE_FINISHES } from '../engine/materials';

interface SpecsTabProps {
  productId: ProductId;
  params: ProductParams;
  materialGrade: MaterialGradeId;
  customDensityKgM3: number;
  surfaceFinish: SurfaceFinishId;
  accessories: AccessoriesConfig;
  tolerances: TolerancesConfig;
  titleBlock: TitleBlockMetadata;
  notes: string[];
  weightSummary: WeightSummary;
  validationIssues: ValidationIssue[];
}

export const SpecsTab: React.FC<SpecsTabProps> = ({
  productId,
  params,
  materialGrade,
  customDensityKgM3,
  surfaceFinish,
  accessories,
  tolerances,
  titleBlock,
  notes,
  weightSummary,
  validationIssues,
}) => {
  const tpl = getTemplateMeta(productId);
  const hasErrors = validationIssues.some((i) => i.severity === 'error');

  const dimensionRows: Array<[string, string]> = [];
  if (productId === 'round-u-bolt') {
    dimensionRows.push(
      ['Bar Diameter (d)', `${params.diameter} mm`],
      ['Inside Width (W)', `${params.insideWidth} mm`],
      ['Centerline Spacing (W + d)', `${(params.insideWidth + params.diameter).toFixed(2)} mm`],
      ['Outside Width (W + 2d)', `${(params.insideWidth + 2 * params.diameter).toFixed(2)} mm`],
      ['Inside Bend Radius (R = W/2)', `${(params.insideWidth / 2).toFixed(2)} mm`],
      ['Overall Height (H)', `${params.overallHeight} mm`],
      [
        'Straight Leg Length (L)',
        `${Math.max(0, params.overallHeight - (params.insideWidth / 2 + params.diameter)).toFixed(2)} mm`,
      ],
      ['Left Thread Length (T1)', `${params.leftThreadLength} mm`],
      ['Right Thread Length (T2)', `${params.rightThreadLength} mm`],
      ['Thread Spec', `M${params.diameter} × ${params.threadPitch}`],
      ['Pipe Nominal Bore Ref', params.pipeNominalBore]
    );
  } else if (productId === 'square-u-bolt') {
    dimensionRows.push(
      ['Bar Diameter (d)', `${params.diameter} mm`],
      ['Inside Width (W)', `${params.insideWidth} mm`],
      ['Outside Width (W + 2d)', `${(params.insideWidth + 2 * params.diameter).toFixed(2)} mm`],
      ['Overall Height (H)', `${params.overallHeight} mm`],
      ['Corner Inside Bend Radius (R)', `${params.bendRadius} mm`],
      ['Left / Right Thread', `${params.leftThreadLength} mm / ${params.rightThreadLength} mm`],
      ['Thread Pitch', `${params.threadPitch} mm`]
    );
  } else if (productId === 'j-bolt') {
    dimensionRows.push(
      ['Bar Diameter (d)', `${params.diameter} mm`],
      ['Overall Length (L)', `${params.overallLength} mm`],
      ['Straight Shank Length', `${params.straightShankLength} mm`],
      ['Hook Inside Radius (Rh)', `${params.hookInsideRadius} mm`],
      ['Hook Opening (G)', `${params.hookOpening} mm`],
      ['Hook Return Length', `${params.hookReturnLength} mm`],
      ['Thread Length (T)', `${params.threadLength} mm`],
      ['Thread Spec', `M${params.diameter} × ${params.threadPitch}`]
    );
  } else if (productId === 'l-bolt') {
    dimensionRows.push(
      ['Bar Diameter (d)', `${params.diameter} mm`],
      ['Vertical Leg Length (Lv)', `${params.verticalLegLength} mm`],
      ['Horizontal Leg Length (Lh)', `${params.horizontalLegLength} mm`],
      ['Bend Angle', `${params.bendAngle}°`],
      ['Inside Bend Radius (R)', `${params.bendRadius} mm`],
      ['Thread Length (T)', `${params.threadLength} mm`],
      ['Thread Spec', `M${params.diameter} × ${params.threadPitch}`]
    );
  } else if (productId === 'pipe-clamp') {
    dimensionRows.push(
      ['Pipe Outside Diameter', `${params.pipeOutsideDiameter} mm`],
      ['Clamp Inside Diameter', `${params.clampInsideDiameter} mm`],
      ['Strip Width × Thickness', `${params.stripWidth} × ${params.stripThickness} mm`],
      ['Mounting Flange Length', `${params.flangeLength} mm`],
      ['Mounting Holes', `2 × Ø${params.mountingHoleDiameter} mm THRU`],
      ['Hole Center Distance (C/C)', `${params.mountingHoleCenterDist} mm`]
    );
  } else {
    dimensionRows.push(
      ['Primary Diameter', `${params.diameter} mm`],
      ['Overall / Shank Length', `${params.overallLength || params.shankLength} mm`],
      ['Thread Pitch', `${params.threadPitch} mm`]
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-[#F1F5F9] dark:bg-[#0b111a] p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* Header Summary */}
        <div className="bg-white dark:bg-[#131c28] border border-slate-300 dark:border-[#263344] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#1E3A5F] dark:text-sky-300">
                {titleBlock.productName} — Technical Specification Sheet
              </h2>
              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold border border-amber-500/30">
                PROTOTYPE — NOT FOR MANUFACTURE
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
              {titleBlock.drawingNumber} | Rev {titleBlock.drawingRevision} ({titleBlock.status}) |
              Template: {tpl.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasErrors ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-500/15 text-red-700 dark:text-red-300 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4" />
                Validation Errors ({validationIssues.length})
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Geometry Valid
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Dimensional Schedule */}
          <div className="bg-white dark:bg-[#131c28] border border-slate-300 dark:border-[#263344] rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#182332] border-b border-slate-200 dark:border-[#263344] text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
              Parametric Dimensions ({titleBlock.units})
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {dimensionRows.map(([k, v]) => (
                  <tr key={k}>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-400">{k}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {v}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">Quantity</td>
                  <td className="px-4 py-2 text-right font-mono font-semibold">
                    {params.quantity} pcs
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Theoretical Weight & Material Schedule */}
          <div className="bg-white dark:bg-[#131c28] border border-slate-300 dark:border-[#263344] rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#182332] border-b border-slate-200 dark:border-[#263344] flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
                Material & Theoretical Weight
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300">
                THEORETICAL ESTIMATES
              </span>
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">Material Grade</td>
                  <td className="px-4 py-2 text-right font-semibold">
                    {MATERIALS[materialGrade].label}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">
                    Provisional Density
                  </td>
                  <td className="px-4 py-2 text-right font-mono">{customDensityKgM3} kg/m³</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">Surface Finish</td>
                  <td className="px-4 py-2 text-right font-semibold">
                    {SURFACE_FINISHES[surfaceFinish].label}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">
                    Developed Centerline Length
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-semibold">
                    {weightSummary.developedLengthMm !== null
                      ? `${weightSummary.developedLengthMm.toFixed(2)} mm`
                      : 'N/A'}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">
                    Net Material Volume / Unit
                  </td>
                  <td className="px-4 py-2 text-right font-mono">
                    {weightSummary.unitVolumeMm3.toFixed(1)} mm³ (
                    {(weightSummary.unitVolumeMm3 / 1000).toFixed(2)} cm³)
                  </td>
                </tr>
                {weightSummary.removedHoleVolumeMm3 > 0 && (
                  <tr>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-400">
                      Deducted Hole Volume / Unit
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-amber-700 dark:text-amber-300">
                      -{weightSummary.removedHoleVolumeMm3.toFixed(1)} mm³
                    </td>
                  </tr>
                )}
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">
                    Est. Product Unit Weight
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-bold text-[#1E3A5F] dark:text-sky-300">
                    {weightSummary.unitWeightKg.toFixed(4)} kg
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400">
                    Est. Accessories / Unit
                  </td>
                  <td className="px-4 py-2 text-right font-mono">
                    {accessories.showAssembly
                      ? `${weightSummary.accessoriesUnitWeightKg.toFixed(4)} kg`
                      : 'Hidden / None'}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-600 dark:text-slate-400 font-semibold">
                    Est. Batch Total ({params.quantity} pcs)
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-bold text-teal-700 dark:text-teal-300">
                    {weightSummary.totalWithAccessoriesWeightKg.toFixed(3)} kg
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Provisional Tolerances & Notes */}
        <div className="bg-white dark:bg-[#131c28] border border-slate-300 dark:border-[#263344] rounded-lg p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
            <Info className="w-4 h-4" />
            Provisional Tolerances & Engineering Notes
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono">
            <div className="p-2 rounded bg-slate-50 dark:bg-[#0f1722] border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-500 block">Diameter Tolerance</span>
              {tolerances.diameterTol}
            </div>
            <div className="p-2 rounded bg-slate-50 dark:bg-[#0f1722] border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-500 block">Length Tolerance</span>
              {tolerances.lengthTol}
            </div>
            <div className="p-2 rounded bg-slate-50 dark:bg-[#0f1722] border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-500 block">Thread Specification</span>
              {tolerances.threadSpec}
            </div>
          </div>
          <ul className="list-disc list-inside text-xs text-slate-700 dark:text-slate-300 space-y-0.5 pt-1">
            {notes.filter(Boolean).map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
