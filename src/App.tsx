import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Undo2,
  Redo2,
  Save,
  Download,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  GitBranch,
  FilePlus2,
  Maximize2,
  Minimize2,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Layers,
} from 'lucide-react';
import {
  AccessoriesConfig,
  CostEstimationConfig,
  Drawing2DOptions,
  DrawingStateSnapshot,
  MaterialGradeId,
  ProductId,
  SavedDrawingRecord,
  SurfaceFinishId,
  TitleBlockMetadata,
  TolerancesConfig,
  View2DType,
  Viewport3DOptions,
  WorkspaceTab,
} from './types/engineering';
import {
  DEFAULT_ACCESSORIES,
  DEFAULT_COST_CONFIG,
  DEFAULT_NOTES,
  DEFAULT_TOLERANCES,
  DemoPreset,
  getTemplateMeta,
} from './engine/templates';
import { MATERIALS } from './engine/materials';
import { validateProductParams } from './engine/validation';
import { calculateWeightSummary } from './engine/weight';
import { TemplateSidebar } from './components/TemplateSidebar';
import { RightInspector } from './components/RightInspector';
import { Drawing2DCanvas } from './components/Drawing2DCanvas';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { MultiViewSheet } from './components/MultiViewSheet';
import { SpecsTab } from './components/SpecsTab';
import { ExportModal } from './components/ExportModal';
import { RevisionModal } from './components/RevisionModal';

const STORAGE_KEY = 'deepika_engineering_drawing_studio_v1';

function createInitialSnapshot(
  productId: ProductId = 'round-u-bolt',
  drawingSeq = 1
): DrawingStateSnapshot {
  const tpl = getTemplateMeta(productId);
  const padded = String(drawingSeq).padStart(6, '0');
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    productId,
    params: { ...tpl.defaultParams },
    materialGrade: 'SS304',
    customDensityKgM3: MATERIALS.SS304.provisionalDensityKgM3,
    surfaceFinish: 'Stainless Steel Polish',
    accessories: { ...DEFAULT_ACCESSORIES },
    tolerances: { ...DEFAULT_TOLERANCES },
    notes: [...DEFAULT_NOTES],
    titleBlock: {
      productName: tpl.name,
      drawingNumber: `DRG/2026-27/${padded}`,
      customerReference: 'ENQ-PROTOTYPE-01',
      customerPartNumber: '',
      drawingRevision: '00',
      drawingDate: today,
      units: 'MM',
      scaleLabel: 'SCHEMATIC / NOT TO SCALE',
      drawnBy: 'Engineering User',
      checkedBy: 'Pending',
      approvedBy: 'Pending',
      sheetNumber: '1 OF 1',
      status: 'DRAFT',
    },
    costConfig: { ...DEFAULT_COST_CONFIG },
    updatedAt: new Date().toISOString(),
    revisionNote: 'Initial drawing',
  };
}

function loadInitialSavedRecords(): SavedDrawingRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedDrawingRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const snap = createInitialSnapshot('round-u-bolt', 1);
  return [
    {
      id: 'drw-initial-1',
      name: 'Round U-Bolt (Demo A)',
      favourite: true,
      revisions: [snap],
      activeRevisionIndex: 0,
      lastModified: snap.updatedAt,
    },
  ];
}

export function App() {
  const [savedDrawings, setSavedDrawings] = useState<SavedDrawingRecord[]>(loadInitialSavedRecords);
  const [activeDrawingId, setActiveDrawingId] = useState<string>(() => {
    const initial = loadInitialSavedRecords();
    return initial[0].id;
  });

  const activeRecord = useMemo(
    () => savedDrawings.find((d) => d.id === activeDrawingId) ?? savedDrawings[0],
    [savedDrawings, activeDrawingId]
  );

  const initialSnap = activeRecord.revisions[activeRecord.activeRevisionIndex] ?? activeRecord.revisions[0];
  const [snapshot, setSnapshot] = useState<DrawingStateSnapshot>(initialSnap);

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<DrawingStateSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<DrawingStateSnapshot[]>([]);

  // Workspace UI state
  const [darkMode, setDarkMode] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('split');
  const [active2DView, setActive2DView] = useState<View2DType>('front');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'templates' | 'params'>('none');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const [drawing2DOptions, setDrawing2DOptions] = useState<Drawing2DOptions>({
    showDimensions: true,
    showCenterlines: true,
    showGrid: true,
    showThreads: true,
    showAnnotations: true,
    lightPaperBackground: true,
  });

  const [viewport3DOptions, setViewport3DOptions] = useState<Viewport3DOptions>({
    cameraType: 'perspective',
    displayMode: 'shaded-edges',
    detailedThreads: false,
    autoRotate: false,
    showGrid: true,
    showAxes: true,
    showReferencePipe: false,
  });

  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewport3DRef = useRef<Viewport3DHandle | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Persist savedDrawings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedDrawings));
    } catch {
      // ignore quota issues
    }
  }, [savedDrawings]);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Helper to commit a state change onto undo stack and update active draft in savedDrawings
  const commitSnapshot = useCallback(
    (updater: (prev: DrawingStateSnapshot) => DrawingStateSnapshot, recordHistory = true) => {
      setSnapshot((prev) => {
        if (prev.titleBlock.status === 'APPROVED') {
          return prev;
        }
        const next = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        if (recordHistory) {
          setUndoStack((u) => [...u.slice(-39), prev]);
          setRedoStack([]);
        }
        setSavedDrawings((records) =>
          records.map((rec) => {
            if (rec.id !== activeDrawingId) return rec;
            const revs = [...rec.revisions];
            revs[rec.activeRevisionIndex] = next;
            return { ...rec, revisions: revs, lastModified: next.updatedAt };
          })
        );
        return next;
      });
    },
    [activeDrawingId]
  );

  const syncActiveRevisionRecord = useCallback(
    (snap: DrawingStateSnapshot) => {
      setSavedDrawings((records) =>
        records.map((rec) => {
          if (rec.id !== activeDrawingId) return rec;
          const revs = [...rec.revisions];
          revs[rec.activeRevisionIndex] = snap;
          return { ...rec, revisions: revs, lastModified: snap.updatedAt };
        })
      );
    },
    [activeDrawingId]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0 || snapshot.titleBlock.status === 'APPROVED') return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, snapshot]);
    setSnapshot(prev);
    syncActiveRevisionRecord(prev);
  }, [undoStack, snapshot, syncActiveRevisionRecord]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0 || snapshot.titleBlock.status === 'APPROVED') return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, snapshot]);
    setSnapshot(next);
    syncActiveRevisionRecord(next);
  }, [redoStack, snapshot, syncActiveRevisionRecord]);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Split divider drag handling
  useEffect(() => {
    if (!isDraggingSplit) return;
    const onMove = (e: MouseEvent) => {
      if (!splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      setSplitPercent(Math.max(25, Math.min(75, pct)));
    };
    const onUp = () => setIsDraggingSplit(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDraggingSplit]);

  // Validation & Weight Calculation
  const validationIssues = useMemo(
    () => validateProductParams(snapshot.productId, snapshot.params, snapshot.customDensityKgM3),
    [snapshot.productId, snapshot.params, snapshot.customDensityKgM3]
  );

  const weightSummary = useMemo(
    () =>
      calculateWeightSummary(
        snapshot.productId,
        snapshot.params,
        snapshot.accessories,
        snapshot.customDensityKgM3
      ),
    [snapshot.productId, snapshot.params, snapshot.accessories, snapshot.customDensityKgM3]
  );

  const hasValidationErrors = validationIssues.some((i) => i.severity === 'error');
  const activeTemplate = getTemplateMeta(snapshot.productId);

  // Template / Demo Selection Handlers
  const handleSelectProduct = (productId: ProductId) => {
    const tpl = getTemplateMeta(productId);
    if (snapshot.titleBlock.status === 'APPROVED') {
      handleCreateNewDrawing(productId);
      return;
    }
    commitSnapshot((prev) => ({
      ...prev,
      productId,
      params: { ...tpl.defaultParams },
      titleBlock: {
        ...prev.titleBlock,
        productName: tpl.name,
      },
    }));
    setMobileDrawer('none');
  };

  const handleSelectDemo = (demo: DemoPreset) => {
    const tpl = getTemplateMeta(demo.productId);
    const mat = MATERIALS[demo.materialGrade];
    if (snapshot.titleBlock.status === 'APPROVED') {
      handleCreateNewDrawing(demo.productId, demo);
      return;
    }
    commitSnapshot((prev) => ({
      ...prev,
      productId: demo.productId,
      params: { ...demo.params },
      materialGrade: demo.materialGrade,
      customDensityKgM3: mat.provisionalDensityKgM3,
      surfaceFinish: demo.surfaceFinish,
      accessories: {
        ...prev.accessories,
        showAssembly: demo.showAccessories,
      },
      titleBlock: {
        ...prev.titleBlock,
        productName: `${tpl.name} (${demo.label.split('—')[0].trim()})`,
        customerReference: `${demo.id.toUpperCase()}-SYNTHETIC`,
      },
    }));
    setMobileDrawer('none');
  };

  const handleCreateNewDrawing = (
    productId: ProductId = snapshot.productId,
    demo?: DemoPreset
  ) => {
    const nextSeq = savedDrawings.length + 1;
    const newSnap = createInitialSnapshot(productId, nextSeq);
    if (demo) {
      newSnap.params = { ...demo.params };
      newSnap.materialGrade = demo.materialGrade;
      newSnap.customDensityKgM3 = MATERIALS[demo.materialGrade].provisionalDensityKgM3;
      newSnap.surfaceFinish = demo.surfaceFinish;
      newSnap.accessories.showAssembly = demo.showAccessories;
    }
    const rec: SavedDrawingRecord = {
      id: `drw-${Date.now()}`,
      name: demo ? demo.label : `${getTemplateMeta(productId).shortName} #${nextSeq}`,
      favourite: false,
      revisions: [newSnap],
      activeRevisionIndex: 0,
      lastModified: newSnap.updatedAt,
    };
    setSavedDrawings((prev) => [rec, ...prev]);
    setActiveDrawingId(rec.id);
    setSnapshot(newSnap);
    setUndoStack([]);
    setRedoStack([]);
  };

  const handleLoadDrawing = (id: string) => {
    const rec = savedDrawings.find((d) => d.id === id);
    if (!rec) return;
    setActiveDrawingId(id);
    const rev = rec.revisions[rec.activeRevisionIndex] ?? rec.revisions[0];
    setSnapshot(rev);
    setUndoStack([]);
    setRedoStack([]);
    setMobileDrawer('none');
  };

  const handleSaveDraft = () => {
    if (snapshot.titleBlock.status === 'APPROVED') {
      setSaveFeedback('Approved (Locked)');
      setTimeout(() => setSaveFeedback(null), 2000);
      return;
    }
    setSavedDrawings((records) =>
      records.map((rec) => {
        if (rec.id !== activeDrawingId) return rec;
        const revs = [...rec.revisions];
        revs[rec.activeRevisionIndex] = { ...snapshot, updatedAt: new Date().toISOString() };
        return { ...rec, revisions: revs, lastModified: new Date().toISOString() };
      })
    );
    setSaveFeedback('Saved locally');
    setTimeout(() => setSaveFeedback(null), 2000);
  };

  const handleCreateNewRevision = (note = 'Updated parameters') => {
    const currentRecord = activeRecord;
    const nextNum = String(currentRecord.revisions.length).padStart(2, '0');
    const newSnap: DrawingStateSnapshot = {
      ...snapshot,
      id: `rev-${Date.now()}`,
      params: { ...snapshot.params },
      accessories: { ...snapshot.accessories },
      tolerances: { ...snapshot.tolerances },
      notes: [...snapshot.notes],
      costConfig: { ...snapshot.costConfig },
      titleBlock: {
        ...snapshot.titleBlock,
        drawingRevision: nextNum,
        status: 'DRAFT',
        approvedBy: 'Pending',
        drawingDate: new Date().toISOString().slice(0, 10),
      },
      updatedAt: new Date().toISOString(),
      revisionNote: note,
    };
    setSavedDrawings((records) =>
      records.map((rec) => {
        if (rec.id !== activeDrawingId) return rec;
        const revs = [...rec.revisions, newSnap];
        return {
          ...rec,
          revisions: revs,
          activeRevisionIndex: revs.length - 1,
          lastModified: newSnap.updatedAt,
        };
      })
    );
    setSnapshot(newSnap);
    setUndoStack([]);
    setRedoStack([]);
  };

  const handleApproveActiveRevision = () => {
    const approvedSnap: DrawingStateSnapshot = {
      ...snapshot,
      titleBlock: {
        ...snapshot.titleBlock,
        status: 'APPROVED',
        approvedBy: 'Local Prototype Approval',
      },
      updatedAt: new Date().toISOString(),
    };
    setSavedDrawings((records) =>
      records.map((rec) => {
        if (rec.id !== activeDrawingId) return rec;
        const revs = [...rec.revisions];
        revs[rec.activeRevisionIndex] = approvedSnap;
        return { ...rec, revisions: revs, lastModified: approvedSnap.updatedAt };
      })
    );
    setSnapshot(approvedSnap);
  };

  const handleSelectRevision = (idx: number) => {
    const rev = activeRecord.revisions[idx];
    if (!rev) return;
    setSavedDrawings((records) =>
      records.map((rec) =>
        rec.id === activeDrawingId ? { ...rec, activeRevisionIndex: idx } : rec
      )
    );
    setSnapshot(rev);
    setUndoStack([]);
    setRedoStack([]);
  };

  const handleDuplicateDrawing = () => {
    const nextSeq = savedDrawings.length + 1;
    const dupSnap: DrawingStateSnapshot = {
      ...snapshot,
      id: `rev-${Date.now()}`,
      titleBlock: {
        ...snapshot.titleBlock,
        drawingNumber: `DRG/2026-27/${String(nextSeq).padStart(6, '0')}`,
        drawingRevision: '00',
        status: 'DRAFT',
        approvedBy: 'Pending',
      },
      updatedAt: new Date().toISOString(),
      revisionNote: `Duplicated from ${snapshot.titleBlock.drawingNumber}`,
    };
    const rec: SavedDrawingRecord = {
      id: `drw-${Date.now()}`,
      name: `${activeRecord.name} (Copy)`,
      favourite: false,
      revisions: [dupSnap],
      activeRevisionIndex: 0,
      lastModified: dupSnap.updatedAt,
    };
    setSavedDrawings((prev) => [rec, ...prev]);
    setActiveDrawingId(rec.id);
    setSnapshot(dupSnap);
    setRevisionModalOpen(false);
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#F1F5F9] dark:bg-[#0b111a] text-[#0F172A] dark:text-slate-100">
      {/* TOP HEADER */}
      <header className="h-12 shrink-0 flex items-center justify-between gap-2 px-3 border-b border-[#CBD5E1] dark:border-[#263344] bg-white dark:bg-[#131c28] shadow-2xs z-30 no-print">
        {/* Brand + Drawing Info */}
        <div className="flex items-center gap-2.5 min-w-0">
          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setLeftOpen((o) => !o)}
              className="hidden lg:flex p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Toggle Template Library"
            >
              {leftOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
          )}

          {/* Deepika Engineering Logo Emblem */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded bg-[#1E3A5F] text-white flex items-center justify-center font-black text-xs tracking-tighter border border-teal-500/40 shadow-xs">
              DE
            </div>
            <div className="leading-tight hidden sm:block">
              <div className="text-xs font-extrabold tracking-tight text-[#1E3A5F] dark:text-sky-300">
                Engineering Drawing Studio
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                Deepika Engineering <span className="opacity-60">• Miraya Tech Lab</span>
              </div>
            </div>
          </div>

          <span className="h-5 w-px bg-slate-300 dark:bg-slate-700 hidden md:block" />

          {/* Active Drawing Pill */}
          <button
            type="button"
            onClick={() => setRevisionModalOpen(true)}
            className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0f1722] hover:border-[#0D9488] text-xs cursor-pointer transition-colors"
            title="Open Revision Manager"
          >
            <span className="font-mono font-semibold text-[#1E3A5F] dark:text-sky-300">
              {snapshot.titleBlock.drawingNumber}
            </span>
            <span className="flex items-center gap-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
              <GitBranch className="w-3 h-3 text-[#0D9488]" />
              Rev {snapshot.titleBlock.drawingRevision}
            </span>
            <span
              className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                snapshot.titleBlock.status === 'APPROVED'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {snapshot.titleBlock.status}
            </span>
          </button>
        </div>

        {/* Center/Right Header Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {/* Mobile / Tablet Drawer Buttons */}
          <button
            type="button"
            onClick={() => setMobileDrawer((d) => (d === 'templates' ? 'none' : 'templates'))}
            className="lg:hidden flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Templates</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawer((d) => (d === 'params' ? 'none' : 'params'))}
            className="lg:hidden flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Params</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0 || snapshot.titleBlock.status === 'APPROVED'}
            title="Undo (Ctrl/Cmd+Z)"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0 || snapshot.titleBlock.status === 'APPROVED'}
            title="Redo (Ctrl/Cmd+Shift+Z)"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => handleCreateNewDrawing()}
            title="Create New Drawing"
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">New</span>
          </button>

          <button
            type="button"
            onClick={handleSaveDraft}
            title="Save Locally"
            className="flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#0D9488]" />
            <span className="hidden sm:inline">{saveFeedback ?? 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setRevisionModalOpen(true)}
            title="Revision History"
            className="md:hidden p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <GitBranch className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1E3A5F] hover:bg-[#162d4b] text-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title={isFullscreen ? 'Exit Fullscreen Workspace' : 'Fullscreen Workspace'}
            className="hidden sm:flex p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            title="Toggle Light / Dark Theme"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <div
            className="hidden sm:flex w-7 h-7 rounded-full bg-teal-600 text-white text-[11px] font-bold items-center justify-center select-none"
            title="Engineering / Sales User (Local Prototype)"
          >
            EU
          </div>

          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setRightOpen((o) => !o)}
              className="hidden lg:flex p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Toggle Parameter Inspector"
            >
              {rightOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* MAIN THREE-PANEL WORKSPACE */}
      <div
        className={`relative flex-1 flex min-h-0 overflow-hidden ${
          exportModalOpen ? 'no-print' : ''
        }`}
      >
        {/* LEFT SIDEBAR (Desktop) */}
        {!isFullscreen && leftOpen && (
          <aside className="hidden lg:block w-72 xl:w-80 shrink-0 border-r border-[#CBD5E1] dark:border-[#263344] overflow-hidden no-print">
            <TemplateSidebar
              activeProductId={snapshot.productId}
              onSelectProduct={handleSelectProduct}
              onSelectDemo={handleSelectDemo}
              savedDrawings={savedDrawings}
              activeDrawingId={activeDrawingId}
              onLoadDrawing={handleLoadDrawing}
              onToggleFavourite={(id) =>
                setSavedDrawings((recs) =>
                  recs.map((r) => (r.id === id ? { ...r, favourite: !r.favourite } : r))
                )
              }
              onDeleteDrawing={(id) => {
                const remaining = savedDrawings.filter((r) => r.id !== id);
                if (remaining.length === 0) return;
                setSavedDrawings(remaining);
                if (id === activeDrawingId) {
                  setActiveDrawingId(remaining[0].id);
                  setSnapshot(
                    remaining[0].revisions[remaining[0].activeRevisionIndex] ??
                      remaining[0].revisions[0]
                  );
                }
              }}
            />
          </aside>
        )}

        {/* CENTRAL WORKSPACE */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Central Tabs Bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#CBD5E1] dark:border-[#263344] bg-white dark:bg-[#131c28] no-print overflow-x-auto">
            <div className="flex items-center gap-1 shrink-0">
              {(
                [
                  ['2d', '2D Drawing'],
                  ['3d', '3D Model'],
                  ['split', 'Split View'],
                  ['multiview', 'Multi-view'],
                  ['specs', 'Technical Specifications'],
                ] as Array<[WorkspaceTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setWorkspaceTab(id)}
                  className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    workspaceTab === id
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="hidden xl:flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              <span>{activeTemplate.name}</span>
              <span>|</span>
              <span>{snapshot.materialGrade}</span>
              <span>|</span>
              <span>{snapshot.surfaceFinish}</span>
            </div>
          </div>

          {/* Central Canvas Area */}
          <div className="flex-1 min-h-0 overflow-hidden p-2 bg-[#F1F5F9] dark:bg-[#0b111a]">
            {workspaceTab === '2d' && (
              <Drawing2DCanvas
                productId={snapshot.productId}
                params={snapshot.params}
                activeView={active2DView}
                onChangeView={setActive2DView}
                options={drawing2DOptions}
                onChangeOptions={(patch) =>
                  setDrawing2DOptions((o) => ({ ...o, ...patch }))
                }
                titleBlock={snapshot.titleBlock}
                materialGrade={snapshot.materialGrade}
                surfaceFinish={snapshot.surfaceFinish}
                tolerances={snapshot.tolerances}
                notes={snapshot.notes}
                validationIssues={validationIssues}
                isFullscreen={isFullscreen}
                onToggleFullscreen={() => setIsFullscreen((f) => !f)}
                onOpenPrintPreview={() => setExportModalOpen(true)}
                svgRefOut={svgRef}
              />
            )}

            {workspaceTab === '3d' && (
              <Viewport3D
                ref={viewport3DRef}
                productId={snapshot.productId}
                params={snapshot.params}
                materialGrade={snapshot.materialGrade}
                surfaceFinish={snapshot.surfaceFinish}
                accessories={snapshot.accessories}
                onChangeAccessories={(patch) =>
                  commitSnapshot(
                    (prev) => ({ ...prev, accessories: { ...prev.accessories, ...patch } }),
                    false
                  )
                }
                options={viewport3DOptions}
                onChangeOptions={(patch) =>
                  setViewport3DOptions((o) => ({ ...o, ...patch }))
                }
                validationIssues={validationIssues}
                isFullscreen={isFullscreen}
                onToggleFullscreen={() => setIsFullscreen((f) => !f)}
                isPreviewOnly={activeTemplate.implementedLevel === 'preview'}
              />
            )}

            {workspaceTab === 'split' && (
              <div
                ref={splitContainerRef}
                className="flex flex-col md:flex-row w-full h-full gap-2 md:gap-0"
              >
                <div
                  className="split-left-pane h-1/2 md:h-full min-w-0 min-h-0"
                  style={{ ['--split-pct' as string]: `${splitPercent}%` }}
                >
                  <Drawing2DCanvas
                    productId={snapshot.productId}
                    params={snapshot.params}
                    activeView={active2DView}
                    onChangeView={setActive2DView}
                    options={drawing2DOptions}
                    onChangeOptions={(patch) =>
                      setDrawing2DOptions((o) => ({ ...o, ...patch }))
                    }
                    titleBlock={snapshot.titleBlock}
                    materialGrade={snapshot.materialGrade}
                    surfaceFinish={snapshot.surfaceFinish}
                    tolerances={snapshot.tolerances}
                    notes={snapshot.notes}
                    validationIssues={validationIssues}
                    compactToolbar
                    svgRefOut={svgRef}
                    onOpenPrintPreview={() => setExportModalOpen(true)}
                  />
                </div>

                {/* Draggable Split Divider */}
                <div
                  onMouseDown={() => setIsDraggingSplit(true)}
                  className="hidden md:flex w-2 shrink-0 items-center justify-center cursor-col-resize group"
                  title="Drag to resize 2D / 3D split"
                >
                  <div className="w-0.5 h-12 rounded bg-slate-300 dark:bg-slate-700 group-hover:bg-[#0D9488] transition-colors" />
                </div>

                <div className="flex-1 min-w-0 min-h-0 h-1/2 md:h-full">
                  <Viewport3D
                    ref={viewport3DRef}
                    productId={snapshot.productId}
                    params={snapshot.params}
                    materialGrade={snapshot.materialGrade}
                    surfaceFinish={snapshot.surfaceFinish}
                    accessories={snapshot.accessories}
                    onChangeAccessories={(patch) =>
                      commitSnapshot(
                        (prev) => ({
                          ...prev,
                          accessories: { ...prev.accessories, ...patch },
                        }),
                        false
                      )
                    }
                    options={viewport3DOptions}
                    onChangeOptions={(patch) =>
                      setViewport3DOptions((o) => ({ ...o, ...patch }))
                    }
                    validationIssues={validationIssues}
                    isPreviewOnly={activeTemplate.implementedLevel === 'preview'}
                  />
                </div>
              </div>
            )}

            {workspaceTab === 'multiview' && (
              <MultiViewSheet
                productId={snapshot.productId}
                params={snapshot.params}
                options={drawing2DOptions}
                onChangeOptions={(patch) =>
                  setDrawing2DOptions((o) => ({ ...o, ...patch }))
                }
                titleBlock={snapshot.titleBlock}
                materialGrade={snapshot.materialGrade}
                surfaceFinish={snapshot.surfaceFinish}
                tolerances={snapshot.tolerances}
                notes={snapshot.notes}
                validationIssues={validationIssues}
                weightSummary={weightSummary}
                onOpenPrintPreview={() => setExportModalOpen(true)}
              />
            )}

            {workspaceTab === 'specs' && (
              <SpecsTab
                productId={snapshot.productId}
                params={snapshot.params}
                materialGrade={snapshot.materialGrade}
                customDensityKgM3={snapshot.customDensityKgM3}
                surfaceFinish={snapshot.surfaceFinish}
                accessories={snapshot.accessories}
                tolerances={snapshot.tolerances}
                titleBlock={snapshot.titleBlock}
                notes={snapshot.notes}
                weightSummary={weightSummary}
                validationIssues={validationIssues}
              />
            )}
          </div>
        </main>

        {/* RIGHT SIDEBAR (Desktop) */}
        {!isFullscreen && rightOpen && (
          <aside className="hidden lg:block w-80 xl:w-[360px] shrink-0 border-l border-[#CBD5E1] dark:border-[#263344] overflow-hidden no-print">
            <RightInspector
              productId={snapshot.productId}
              params={snapshot.params}
              onChangeParams={(patch) =>
                commitSnapshot((prev) => ({ ...prev, params: { ...prev.params, ...patch } }))
              }
              onResetDefaults={() =>
                commitSnapshot((prev) => ({
                  ...prev,
                  params: { ...getTemplateMeta(prev.productId).defaultParams },
                }))
              }
              materialGrade={snapshot.materialGrade}
              onChangeMaterial={(mat: MaterialGradeId) =>
                commitSnapshot((prev) => ({
                  ...prev,
                  materialGrade: mat,
                  customDensityKgM3: MATERIALS[mat].provisionalDensityKgM3,
                }))
              }
              customDensityKgM3={snapshot.customDensityKgM3}
              onChangeDensity={(d) =>
                commitSnapshot((prev) => ({ ...prev, customDensityKgM3: d }))
              }
              surfaceFinish={snapshot.surfaceFinish}
              onChangeSurfaceFinish={(fin: SurfaceFinishId) =>
                commitSnapshot((prev) => ({ ...prev, surfaceFinish: fin }))
              }
              accessories={snapshot.accessories}
              onChangeAccessories={(patch: Partial<AccessoriesConfig>) =>
                commitSnapshot((prev) => ({
                  ...prev,
                  accessories: { ...prev.accessories, ...patch },
                }))
              }
              tolerances={snapshot.tolerances}
              onChangeTolerances={(patch: Partial<TolerancesConfig>) =>
                commitSnapshot((prev) => ({
                  ...prev,
                  tolerances: { ...prev.tolerances, ...patch },
                }))
              }
              notes={snapshot.notes}
              onChangeNotes={(notes) => commitSnapshot((prev) => ({ ...prev, notes }))}
              titleBlock={snapshot.titleBlock}
              onChangeTitleBlock={(patch: Partial<TitleBlockMetadata>) =>
                commitSnapshot((prev) => ({
                  ...prev,
                  titleBlock: { ...prev.titleBlock, ...patch },
                }))
              }
              costConfig={snapshot.costConfig}
              onChangeCostConfig={(patch: Partial<CostEstimationConfig>) =>
                commitSnapshot((prev) => ({
                  ...prev,
                  costConfig: { ...prev.costConfig, ...patch },
                }))
              }
              weightSummary={weightSummary}
              validationIssues={validationIssues}
              onCreateNewRevision={() => handleCreateNewRevision()}
            />
          </aside>
        )}

        {/* MOBILE / TABLET DRAWERS & BOTTOM SHEET */}
        {mobileDrawer === 'templates' && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="w-80 max-w-[85vw] h-full shadow-2xl border-r border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131c28]">
              <TemplateSidebar
                activeProductId={snapshot.productId}
                onSelectProduct={handleSelectProduct}
                onSelectDemo={handleSelectDemo}
                savedDrawings={savedDrawings}
                activeDrawingId={activeDrawingId}
                onLoadDrawing={handleLoadDrawing}
                onToggleFavourite={(id) =>
                  setSavedDrawings((recs) =>
                    recs.map((r) => (r.id === id ? { ...r, favourite: !r.favourite } : r))
                  )
                }
                onDeleteDrawing={(id) => {
                  const remaining = savedDrawings.filter((r) => r.id !== id);
                  if (remaining.length > 0) setSavedDrawings(remaining);
                }}
              />
            </div>
            <div
              className="flex-1 bg-slate-950/50"
              onClick={() => setMobileDrawer('none')}
            />
          </div>
        )}

        {mobileDrawer === 'params' && (
          <div className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end md:flex-row md:justify-end">
            <div
              className="flex-1 bg-slate-950/50"
              onClick={() => setMobileDrawer('none')}
            />
            <div className="h-[72vh] md:h-full md:w-96 shadow-2xl border-t md:border-t-0 md:border-l border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131c28] rounded-t-xl md:rounded-none overflow-hidden">
              <RightInspector
                productId={snapshot.productId}
                params={snapshot.params}
                onChangeParams={(patch) =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    params: { ...prev.params, ...patch },
                  }))
                }
                onResetDefaults={() =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    params: { ...getTemplateMeta(prev.productId).defaultParams },
                  }))
                }
                materialGrade={snapshot.materialGrade}
                onChangeMaterial={(mat) =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    materialGrade: mat,
                    customDensityKgM3: MATERIALS[mat].provisionalDensityKgM3,
                  }))
                }
                customDensityKgM3={snapshot.customDensityKgM3}
                onChangeDensity={(d) =>
                  commitSnapshot((prev) => ({ ...prev, customDensityKgM3: d }))
                }
                surfaceFinish={snapshot.surfaceFinish}
                onChangeSurfaceFinish={(fin) =>
                  commitSnapshot((prev) => ({ ...prev, surfaceFinish: fin }))
                }
                accessories={snapshot.accessories}
                onChangeAccessories={(patch) =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    accessories: { ...prev.accessories, ...patch },
                  }))
                }
                tolerances={snapshot.tolerances}
                onChangeTolerances={(patch) =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    tolerances: { ...prev.tolerances, ...patch },
                  }))
                }
                notes={snapshot.notes}
                onChangeNotes={(notes) => commitSnapshot((prev) => ({ ...prev, notes }))}
                titleBlock={snapshot.titleBlock}
                onChangeTitleBlock={(patch) =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    titleBlock: { ...prev.titleBlock, ...patch },
                  }))
                }
                costConfig={snapshot.costConfig}
                onChangeCostConfig={(patch) =>
                  commitSnapshot((prev) => ({
                    ...prev,
                    costConfig: { ...prev.costConfig, ...patch },
                  }))
                }
                weightSummary={weightSummary}
                validationIssues={validationIssues}
                onCreateNewRevision={() => handleCreateNewRevision()}
              />
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM STATUS BAR */}
      <footer className="h-7 shrink-0 flex items-center justify-between gap-3 px-3 border-t border-[#CBD5E1] dark:border-[#263344] bg-white dark:bg-[#131c28] text-[10px] font-mono text-slate-600 dark:text-slate-400 no-print overflow-x-auto">
        <div className="flex items-center gap-3 whitespace-nowrap">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {activeTemplate.shortName}
          </span>
          <span>UNITS: {snapshot.titleBlock.units}</span>
          <span className="hidden sm:inline">SCALE: {snapshot.titleBlock.scaleLabel}</span>
          <span className="text-[#1E3A5F] dark:text-sky-300 font-semibold">
            THEOR. UNIT WT: {weightSummary.unitWeightKg.toFixed(4)} kg
          </span>
          {weightSummary.developedLengthMm !== null && (
            <span className="hidden md:inline">
              DEV. LEN: {weightSummary.developedLengthMm.toFixed(1)} mm
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 whitespace-nowrap">
          {hasValidationErrors ? (
            <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
              <AlertTriangle className="w-3 h-3" />
              INVALID GEOMETRY
            </span>
          ) : (
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-3 h-3" />
              VALID
            </span>
          )}
          <span>REV {snapshot.titleBlock.drawingRevision}</span>
          <span className="hidden sm:inline text-amber-700 dark:text-amber-300 font-semibold">
            PROTOTYPE — LOCAL STORAGE
          </span>
        </div>
      </footer>

      {/* MODALS */}
      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        productId={snapshot.productId}
        params={snapshot.params}
        materialGrade={snapshot.materialGrade}
        customDensityKgM3={snapshot.customDensityKgM3}
        surfaceFinish={snapshot.surfaceFinish}
        accessories={snapshot.accessories}
        tolerances={snapshot.tolerances}
        notes={snapshot.notes}
        titleBlock={snapshot.titleBlock}
        weightSummary={weightSummary}
        validationIssues={validationIssues}
        svgElementRef={svgRef}
      />

      <RevisionModal
        isOpen={revisionModalOpen}
        onClose={() => setRevisionModalOpen(false)}
        record={activeRecord}
        onSelectRevision={handleSelectRevision}
        onCreateRevision={(note) => handleCreateNewRevision(note)}
        onApproveActiveRevision={handleApproveActiveRevision}
        onDuplicateDrawing={handleDuplicateDrawing}
        onRenameDrawing={(name) =>
          setSavedDrawings((recs) =>
            recs.map((r) => (r.id === activeDrawingId ? { ...r, name } : r))
          )
        }
      />
    </div>
  );
}

export default App;
