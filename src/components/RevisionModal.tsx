import React, { useMemo, useState } from 'react';
import {
  X,
  GitBranch,
  CheckCircle2,
  CopyPlus,
  History,
  ArrowLeftRight,
  Lock,
} from 'lucide-react';
import { DrawingStateSnapshot, SavedDrawingRecord } from '../types/engineering';

interface RevisionModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: SavedDrawingRecord;
  onSelectRevision: (index: number) => void;
  onCreateRevision: (note: string) => void;
  onApproveActiveRevision: () => void;
  onDuplicateDrawing: () => void;
  onRenameDrawing: (name: string) => void;
}

export const RevisionModal: React.FC<RevisionModalProps> = ({
  isOpen,
  onClose,
  record,
  onSelectRevision,
  onCreateRevision,
  onApproveActiveRevision,
  onDuplicateDrawing,
  onRenameDrawing,
}) => {
  const [newRevNote, setNewRevNote] = useState('Updated parameters');
  const [renameVal, setRenameVal] = useState(record.name);
  const [compareLeftIdx, setCompareLeftIdx] = useState(0);
  const [compareRightIdx, setCompareRightIdx] = useState(
    Math.max(0, record.revisions.length - 1)
  );

  const diffs = useMemo(() => {
    const a: DrawingStateSnapshot | undefined = record.revisions[compareLeftIdx];
    const b: DrawingStateSnapshot | undefined = record.revisions[compareRightIdx];
    if (!a || !b) return [];

    const changes: Array<{ field: string; fromVal: string; toVal: string }> = [];
    if (a.productId !== b.productId) {
      changes.push({ field: 'Product Template', fromVal: a.productId, toVal: b.productId });
    }
    if (a.materialGrade !== b.materialGrade) {
      changes.push({ field: 'Material Grade', fromVal: a.materialGrade, toVal: b.materialGrade });
    }
    if (a.surfaceFinish !== b.surfaceFinish) {
      changes.push({ field: 'Surface Finish', fromVal: a.surfaceFinish, toVal: b.surfaceFinish });
    }
    const keys = Object.keys(a.params) as Array<keyof typeof a.params>;
    for (const k of keys) {
      if (a.params[k] !== b.params[k]) {
        changes.push({
          field: String(k),
          fromVal: String(a.params[k]),
          toVal: String(b.params[k]),
        });
      }
    }
    return changes;
  }, [record.revisions, compareLeftIdx, compareRightIdx]);

  if (!isOpen) return null;

  const activeRev = record.revisions[record.activeRevisionIndex];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131c28] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182332]">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#0D9488]" />
            <div>
              <h2 className="text-sm font-bold text-[#1E3A5F] dark:text-sky-300">
                Drawing Revision Manager — {record.name}
              </h2>
              <p className="text-[10px] text-slate-500">
                Local-only browser storage. Approved revisions are immutable snapshots.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left: Actions & Revision Timeline */}
          <div className="md:col-span-6 space-y-4">
            {/* Rename & Duplicate */}
            <div className="p-3 rounded-md border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <label className="text-[10px] font-semibold uppercase text-slate-500">
                Drawing Name
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={renameVal}
                  onChange={(e) => setRenameVal(e.target.value)}
                  className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onRenameDrawing(renameVal.trim() || record.name)}
                  className="px-2.5 py-1 rounded bg-slate-800 dark:bg-slate-700 text-white text-xs cursor-pointer"
                >
                  Rename
                </button>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={onDuplicateDrawing}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs cursor-pointer"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                  Duplicate Drawing
                </button>
                {activeRev?.titleBlock.status === 'DRAFT' && (
                  <button
                    type="button"
                    onClick={onApproveActiveRevision}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Rev {activeRev.titleBlock.drawingRevision}
                  </button>
                )}
              </div>
            </div>

            {/* Create New Revision */}
            <div className="p-3 rounded-md border border-teal-500/30 bg-teal-50/50 dark:bg-teal-950/20 space-y-2 text-xs">
              <div className="font-semibold flex items-center gap-1.5 text-teal-800 dark:text-teal-300">
                <GitBranch className="w-3.5 h-3.5" />
                Create New Revision (Preserves Prior Snapshots)
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newRevNote}
                  onChange={(e) => setNewRevNote(e.target.value)}
                  placeholder="Revision change note..."
                  className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => onCreateRevision(newRevNote.trim() || 'Revision update')}
                  className="px-3 py-1 rounded bg-[#0D9488] hover:bg-[#0b7e74] text-white font-medium cursor-pointer"
                >
                  + Rev
                </button>
              </div>
            </div>

            {/* History List */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Revision History ({record.revisions.length})
              </div>
              {record.revisions.map((rev, idx) => {
                const isActive = idx === record.activeRevisionIndex;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => onSelectRevision(idx)}
                    className={`w-full text-left p-2.5 rounded border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#0D9488] bg-teal-50/70 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1722] hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs">
                        Rev {rev.titleBlock.drawingRevision} — {rev.revisionNote}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold flex items-center gap-1 ${
                          rev.titleBlock.status === 'APPROVED'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {rev.titleBlock.status === 'APPROVED' && <Lock className="w-2.5 h-2.5" />}
                        {rev.titleBlock.status}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      {rev.titleBlock.drawingNumber} | {new Date(rev.updatedAt).toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Parameter Change Comparison */}
          <div className="md:col-span-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E3A5F] dark:text-sky-400">
              <ArrowLeftRight className="w-4 h-4" />
              Compare Parameter Changes
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-[10px] text-slate-500 block mb-0.5">Base Revision</label>
                <select
                  value={compareLeftIdx}
                  onChange={(e) => setCompareLeftIdx(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1"
                >
                  {record.revisions.map((r, i) => (
                    <option key={r.id} value={i}>
                      Rev {r.titleBlock.drawingRevision} ({r.titleBlock.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-0.5">Target Revision</label>
                <select
                  value={compareRightIdx}
                  onChange={(e) => setCompareRightIdx(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f1722] px-2 py-1"
                >
                  {record.revisions.map((r, i) => (
                    <option key={r.id} value={i}>
                      Rev {r.titleBlock.drawingRevision} ({r.titleBlock.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded border border-slate-200 dark:border-slate-700 overflow-hidden">
              {diffs.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No parameter or material differences between the selected revisions.
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-[#182332] border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-1.5 text-left">Parameter</th>
                      <th className="px-3 py-1.5 text-right">Base</th>
                      <th className="px-3 py-1.5 text-right">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono text-[11px]">
                    {diffs.map((d) => (
                      <tr key={d.field}>
                        <td className="px-3 py-1.5 font-sans text-slate-700 dark:text-slate-300">
                          {d.field}
                        </td>
                        <td className="px-3 py-1.5 text-right text-red-600 dark:text-red-400">
                          {d.fromVal}
                        </td>
                        <td className="px-3 py-1.5 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                          {d.toVal}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
