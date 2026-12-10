import React, { useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Grid3x3,
  Ruler,
  Crosshair,
  MessageSquare,
  Sun,
  Moon,
  Printer,
  Expand,
  AlertTriangle,
  Scissors,
} from 'lucide-react';
import {
  Arc2D,
  Dimension2D,
  ViewGeometry2D,
  buildViewGeometry2D,
} from '../engine/geometry2d';
import {
  Drawing2DOptions,
  MaterialGradeId,
  ProductId,
  ProductParams,
  SurfaceFinishId,
  TitleBlockMetadata,
  TolerancesConfig,
  ValidationIssue,
  View2DType,
} from '../types/engineering';

interface Drawing2DCanvasProps {
  productId: ProductId;
  params: ProductParams;
  activeView: View2DType;
  onChangeView: (view: View2DType) => void;
  options: Drawing2DOptions;
  onChangeOptions: (next: Partial<Drawing2DOptions>) => void;
  titleBlock: TitleBlockMetadata;
  materialGrade: MaterialGradeId;
  surfaceFinish: SurfaceFinishId;
  tolerances: TolerancesConfig;
  notes: string[];
  validationIssues: ValidationIssue[];
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onOpenPrintPreview?: () => void;
  svgRefOut?: React.RefObject<SVGSVGElement>;
  compactToolbar?: boolean;
  hideTitleBlock?: boolean;
  hideToolbar?: boolean;
}

function svgArcD(a: Arc2D): string {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  let start = a.startDeg;
  let end = a.endDeg;
  if (end < start) end += 360;
  const sweepDeg = end - start;
  const x1 = a.cx + a.r * Math.cos(rad(start));
  const y1 = -(a.cy + a.r * Math.sin(rad(start)));
  const x2 = a.cx + a.r * Math.cos(rad(end));
  const y2 = -(a.cy + a.r * Math.sin(rad(end)));
  const largeArc = sweepDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(3)} ${y1.toFixed(3)} A ${a.r.toFixed(3)} ${a.r.toFixed(3)} 0 ${largeArc} 0 ${x2.toFixed(3)} ${y2.toFixed(3)}`;
}

export const Drawing2DCanvas: React.FC<Drawing2DCanvasProps> = ({
  productId,
  params,
  activeView,
  onChangeView,
  options,
  onChangeOptions,
  titleBlock,
  materialGrade,
  surfaceFinish,
  tolerances,
  notes,
  validationIssues,
  isFullscreen,
  onToggleFullscreen,
  onOpenPrintPreview,
  svgRefOut,
  compactToolbar = false,
  hideTitleBlock = false,
  hideToolbar = false,
}) => {
  const internalRef = useRef<SVGSVGElement>(null);
  const svgRef = svgRefOut ?? internalRef;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const hasErrors = validationIssues.some((i) => i.severity === 'error');

  // Keep last valid geometry if current params have validation errors
  const lastValidGeomRef = useRef<ViewGeometry2D | null>(null);
  const geom = useMemo(() => {
    if (!hasErrors) {
      const built = buildViewGeometry2D(productId, params, activeView);
      lastValidGeomRef.current = built;
      return built;
    }
    if (lastValidGeomRef.current && lastValidGeomRef.current.view === activeView) {
      return lastValidGeomRef.current;
    }
    return buildViewGeometry2D(productId, params, activeView);
  }, [productId, params, activeView, hasErrors]);

  // Compute viewBox sized cleanly around geometry + dimension margins
  const { minX, minY, maxX, maxY } = geom.bounds;
  const partW = Math.max(20, maxX - minX);
  const partH = Math.max(20, maxY - minY);
  const refSpan = Math.max(partW, partH);
  const margin = Math.max(55, refSpan * 0.42);
  const vbX = minX - margin;
  const vbY = -maxY - margin;
  const vbW = partW + margin * 2;
  const vbH = partH + margin * 2;

  // Dynamic stroke & font scaling so extreme dimensions stay legible
  const u = Math.max(vbW, vbH) / 420;
  const outlineStroke = 1.65 * u;
  const thinStroke = 0.72 * u;
  const centerStroke = 0.65 * u;
  const fontSize = 10.5 * u;
  const extOvershoot = 3.5 * u;
  const extGap = 2.0 * u;

  const isLight = options.lightPaperBackground;
  const colors = isLight
    ? {
        bg: '#ffffff',
        gridMinor: '#e2e8f0',
        gridMajor: '#cbd5e1',
        outline: '#0f172a',
        hidden: '#64748b',
        centerline: '#dc2626',
        thread: '#0284c7',
        dim: '#1e3a5f',
        dimText: '#0f172a',
        dimBg: '#ffffff',
        annotation: '#334155',
      }
    : {
        bg: '#101722',
        gridMinor: '#1b2636',
        gridMajor: '#263344',
        outline: '#e2e8f0',
        hidden: '#64748b',
        centerline: '#f87171',
        thread: '#38bdf8',
        dim: '#60a5fa',
        dimText: '#f8fafc',
        dimBg: '#101722',
        annotation: '#94a3b8',
      };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.25, Math.min(8, z * factor)));
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
  };

  const handleMouseUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const overlapsAny = (b: { x1: number; y1: number; x2: number; y2: number }) =>
    placedBoxes.some(
      (p) => !(b.x2 < p.x1 || b.x1 > p.x2 || b.y2 < p.y1 || b.y1 > p.y2)
    );

  const renderDimension = (dim: Dimension2D, idx: number) => {
    if (dim.kind === 'linear') {
      const x1 = dim.p1.x;
      const y1 = -dim.p1.y;
      const x2 = dim.p2.x;
      const y2 = -dim.p2.y;

      let dx1 = x1;
      let dy1 = y1;
      let dx2 = x2;
      let dy2 = y2;

      if (dim.orientation === 'horizontal') {
        // Positive offset = UP (-Y in SVG), negative = DOWN (+Y in SVG)
        const targetY = (dim.offset >= 0 ? Math.min(y1, y2) : Math.max(y1, y2)) - dim.offset;
        dy1 = targetY;
        dy2 = targetY;
      } else if (dim.orientation === 'vertical') {
        // Positive offset = RIGHT (+X), negative = LEFT (-X)
        const targetX = (dim.offset >= 0 ? Math.max(x1, x2) : Math.min(x1, x2)) + dim.offset;
        dx1 = targetX;
        dx2 = targetX;
      } else {
        // Aligned
        const vx = x2 - x1;
        const vy = y2 - y1;
        const len = Math.hypot(vx, vy) || 1;
        const nx = -vy / len;
        const ny = vx / len;
        dx1 = x1 + nx * dim.offset;
        dy1 = y1 + ny * dim.offset;
        dx2 = x2 + nx * dim.offset;
        dy2 = y2 + ny * dim.offset;
      }

      let midX = (dx1 + dx2) / 2;
      let midY = (dy1 + dy2) / 2;
      const span = Math.hypot(dx2 - dx1, dy2 - dy1);
      const isVerticalText = dim.orientation === 'vertical' && span > fontSize * 2.5;
      const textAngle = isVerticalText ? -90 : 0;
      const boxW = (dim.text.length * 0.62 + 1.4) * fontSize;
      const boxH = fontSize * 1.35;

      // Avoid overlapping previously placed label bounding boxes
      const effW = isVerticalText ? boxH : boxW;
      const effH = isVerticalText ? boxW : boxH;
      for (let tries = 0; tries < 4; tries++) {
        const candidate = {
          x1: midX - effW / 2,
          y1: midY - effH / 2,
          x2: midX + effW / 2,
          y2: midY + effH / 2,
        };
        if (!overlapsAny(candidate)) {
          placedBoxes.push(candidate);
          break;
        }
        if (dim.orientation === 'vertical') {
          midX += (dim.offset >= 0 ? 1 : -1) * effW * 1.2;
        } else {
          midY += (dim.offset >= 0 ? -1 : 1) * effH * 1.2;
        }
      }

      // Extension line vector
      const extDir1X = dx1 - x1;
      const extDir1Y = dy1 - y1;
      const extLen1 = Math.hypot(extDir1X, extDir1Y);
      const extDir2X = dx2 - x2;
      const extDir2Y = dy2 - y2;
      const extLen2 = Math.hypot(extDir2X, extDir2Y);

      return (
        <g key={`dim-${idx}`} className="select-none">
          {extLen1 > 0.5 && (
            <line
              x1={x1 + (extDir1X / extLen1) * extGap}
              y1={y1 + (extDir1Y / extLen1) * extGap}
              x2={dx1 + (extDir1X / extLen1) * extOvershoot}
              y2={dy1 + (extDir1Y / extLen1) * extOvershoot}
              stroke={colors.dim}
              strokeWidth={thinStroke * 0.85}
            />
          )}
          {extLen2 > 0.5 && (
            <line
              x1={x2 + (extDir2X / extLen2) * extGap}
              y1={y2 + (extDir2Y / extLen2) * extGap}
              x2={dx2 + (extDir2X / extLen2) * extOvershoot}
              y2={dy2 + (extDir2Y / extLen2) * extOvershoot}
              stroke={colors.dim}
              strokeWidth={thinStroke * 0.85}
            />
          )}
          <line
            x1={dx1}
            y1={dy1}
            x2={dx2}
            y2={dy2}
            stroke={colors.dim}
            strokeWidth={thinStroke}
            markerStart={span > fontSize * 2 ? 'url(#dim-arrow-start)' : undefined}
            markerEnd={span > fontSize * 2 ? 'url(#dim-arrow-end)' : undefined}
          />
          <g transform={`translate(${midX}, ${midY}) rotate(${textAngle})`}>
            <rect
              x={-boxW / 2}
              y={-boxH / 2}
              width={boxW}
              height={boxH}
              rx={1.5 * u}
              fill={colors.dimBg}
              fillOpacity={0.92}
            />
            <text
              x={0}
              y={fontSize * 0.34}
              textAnchor="middle"
              fill={colors.dimText}
              fontSize={fontSize}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fontWeight={600}
            >
              {dim.text}
            </text>
          </g>
        </g>
      );
    }

    if (dim.kind === 'radius' || dim.kind === 'diameter') {
      const rad = (dim.angleDeg * Math.PI) / 180;
      const cx = dim.center.x;
      const cy = -dim.center.y;
      const px = cx + dim.radius * Math.cos(rad);
      const py = cy - dim.radius * Math.sin(rad);
      const leader = dim.leaderLength ?? 16 * u;
      const ex = px + leader * Math.cos(rad);
      const ey = py - leader * Math.sin(rad);
      const dir = Math.cos(rad) >= 0 ? 1 : -1;
      const shelfEndX = ex + dir * 16 * u;

      return (
        <g key={`dim-${idx}`} className="select-none">
          <line
            x1={cx}
            y1={cy}
            x2={ex}
            y2={ey}
            stroke={colors.dim}
            strokeWidth={thinStroke * 0.85}
            strokeDasharray={dim.kind === 'radius' ? undefined : `${2 * u} ${2 * u}`}
          />
          <line
            x1={px}
            y1={py}
            x2={ex}
            y2={ey}
            stroke={colors.dim}
            strokeWidth={thinStroke}
            markerStart="url(#dim-arrow-start)"
          />
          <line
            x1={ex}
            y1={ey}
            x2={shelfEndX}
            y2={ey}
            stroke={colors.dim}
            strokeWidth={thinStroke}
          />
          <text
            x={shelfEndX + dir * 2.5 * u}
            y={ey + fontSize * 0.34}
            textAnchor={dir > 0 ? 'start' : 'end'}
            fill={colors.dimText}
            fontSize={fontSize}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fontWeight={600}
          >
            {dim.text}
          </text>
        </g>
      );
    }

    if (dim.kind === 'angle') {
      const arc: Arc2D = {
        cx: dim.vertex.x,
        cy: dim.vertex.y,
        r: dim.arcRadius,
        startDeg: dim.startDeg,
        endDeg: dim.endDeg,
      };
      let midDeg = (dim.startDeg + dim.endDeg) / 2;
      if (dim.endDeg < dim.startDeg) {
        midDeg = (dim.startDeg + dim.endDeg + 360) / 2;
      }
      const midRad = (midDeg * Math.PI) / 180;
      const tx = dim.vertex.x + (dim.arcRadius + fontSize * 1.1) * Math.cos(midRad);
      const ty = -(dim.vertex.y + (dim.arcRadius + fontSize * 1.1) * Math.sin(midRad));

      return (
        <g key={`dim-${idx}`} className="select-none">
          <path
            d={svgArcD(arc)}
            fill="none"
            stroke={colors.dim}
            strokeWidth={thinStroke}
          />
          <text
            x={tx}
            y={ty + fontSize * 0.34}
            textAnchor="middle"
            fill={colors.dimText}
            fontSize={fontSize}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fontWeight={600}
          >
            {dim.text}
          </text>
        </g>
      );
    }

    if (dim.kind === 'callout') {
      const tx = dim.target.x;
      const ty = -dim.target.y;
      const ex = dim.elbow.x;
      const ey = -dim.elbow.y;
      const dir = ex >= tx ? 1 : -1;
      const shelfEndX = ex + dir * 18 * u;

      return (
        <g key={`dim-${idx}`} className="select-none">
          <line
            x1={tx}
            y1={ty}
            x2={ex}
            y2={ey}
            stroke={colors.dim}
            strokeWidth={thinStroke}
            markerStart="url(#dim-arrow-start)"
          />
          <line
            x1={ex}
            y1={ey}
            x2={shelfEndX}
            y2={ey}
            stroke={colors.dim}
            strokeWidth={thinStroke}
          />
          <text
            x={shelfEndX + dir * 2.5 * u}
            y={ey + fontSize * 0.34}
            textAnchor={dir > 0 ? 'start' : 'end'}
            fill={colors.dimText}
            fontSize={fontSize}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fontWeight={600}
          >
            {dim.text}
          </text>
        </g>
      );
    }

    return null;
  };

  // Grid step nicely rounded to 10, 20, 50, or 100 mm
  const rawGrid = refSpan / 10;
  const gridStep =
    rawGrid > 80 ? 100 : rawGrid > 35 ? 50 : rawGrid > 15 ? 20 : 10;

  // Apply zoom + pan by transforming the viewBox around center
  const zoomedW = vbW / zoom;
  const zoomedH = vbH / zoom;
  const centerX = vbX + vbW / 2 - (pan.x * zoomedW) / 700;
  const centerY = vbY + vbH / 2 - (pan.y * zoomedH) / 500;
  const activeVb = `${(centerX - zoomedW / 2).toFixed(2)} ${(centerY - zoomedH / 2).toFixed(2)} ${zoomedW.toFixed(2)} ${zoomedH.toFixed(2)}`;

  const gridLines = useMemo(() => {
    const startX = Math.floor((vbX - vbW) / gridStep) * gridStep;
    const endX = Math.ceil((vbX + vbW * 2) / gridStep) * gridStep;
    const startY = Math.floor((vbY - vbH) / gridStep) * gridStep;
    const endY = Math.ceil((vbY + vbH * 2) / gridStep) * gridStep;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let x = startX; x <= endX && xs.length < 140; x += gridStep) xs.push(x);
    for (let y = startY; y <= endY && ys.length < 140; y += gridStep) ys.push(y);
    return { xs, ys };
  }, [vbX, vbY, vbW, vbH, gridStep]);

  return (
    <div
      className={`relative flex flex-col w-full h-full overflow-hidden rounded-lg border ${
        isLight
          ? 'bg-white border-slate-300 text-slate-900'
          : 'bg-[#101722] border-[#263344] text-slate-100'
      }`}
    >
      {/* 2D Drawing Toolbar */}
      {!hideToolbar && (
      <div
        className={`flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 border-b text-xs no-print ${
          isLight
            ? 'bg-slate-50 border-slate-200 text-slate-700'
            : 'bg-[#131c28] border-[#263344] text-slate-300'
        }`}
      >
        {/* View Switcher */}
        <div className="flex items-center gap-1">
          {(['front', 'top', 'side', 'isometric'] as View2DType[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onChangeView(v)}
              className={`px-2 py-1 rounded font-medium capitalize transition-colors cursor-pointer ${
                activeView === v
                  ? 'bg-[#1E3A5F] text-white'
                  : isLight
                    ? 'hover:bg-slate-200 text-slate-600'
                    : 'hover:bg-slate-800 text-slate-300'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        {/* Display & Zoom Tools */}
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            title="Zoom In"
            onClick={() => setZoom((z) => Math.min(8, z * 1.2))}
            className="p-1.5 rounded hover:bg-slate-500/15 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Zoom Out"
            onClick={() => setZoom((z) => Math.max(0.25, z / 1.2))}
            className="p-1.5 rounded hover:bg-slate-500/15 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Fit to Viewport / Reset View"
            onClick={resetView}
            className="p-1.5 rounded hover:bg-slate-500/15 cursor-pointer flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {!compactToolbar && <span className="hidden sm:inline">Fit</span>}
          </button>

          <span className="h-4 w-px bg-slate-400/30 mx-0.5" />

          <button
            type="button"
            title="Toggle Dimensions"
            onClick={() => onChangeOptions({ showDimensions: !options.showDimensions })}
            className={`p-1.5 rounded cursor-pointer ${
              options.showDimensions ? 'bg-teal-600/20 text-teal-600 dark:text-teal-400' : 'opacity-60 hover:opacity-100'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Toggle Centerlines"
            onClick={() => onChangeOptions({ showCenterlines: !options.showCenterlines })}
            className={`p-1.5 rounded cursor-pointer ${
              options.showCenterlines ? 'bg-teal-600/20 text-teal-600 dark:text-teal-400' : 'opacity-60 hover:opacity-100'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Toggle Grid"
            onClick={() => onChangeOptions({ showGrid: !options.showGrid })}
            className={`p-1.5 rounded cursor-pointer ${
              options.showGrid ? 'bg-teal-600/20 text-teal-600 dark:text-teal-400' : 'opacity-60 hover:opacity-100'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Toggle Thread Representation"
            onClick={() => onChangeOptions({ showThreads: !options.showThreads })}
            className={`p-1.5 rounded cursor-pointer ${
              options.showThreads ? 'bg-teal-600/20 text-teal-600 dark:text-teal-400' : 'opacity-60 hover:opacity-100'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Toggle Title Block & Notes"
            onClick={() => onChangeOptions({ showAnnotations: !options.showAnnotations })}
            className={`p-1.5 rounded cursor-pointer ${
              options.showAnnotations ? 'bg-teal-600/20 text-teal-600 dark:text-teal-400' : 'opacity-60 hover:opacity-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Toggle Sheet Paper / Dark CAD Background"
            onClick={() =>
              onChangeOptions({ lightPaperBackground: !options.lightPaperBackground })
            }
            className="p-1.5 rounded hover:bg-slate-500/15 cursor-pointer"
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          {onOpenPrintPreview && (
            <button
              type="button"
              title="Print / Export Sheet"
              onClick={onOpenPrintPreview}
              className="p-1.5 rounded hover:bg-slate-500/15 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleFullscreen && (
            <button
              type="button"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              onClick={onToggleFullscreen}
              className="p-1.5 rounded hover:bg-slate-500/15 cursor-pointer"
            >
              {isFullscreen ? (
                <Maximize2 className="w-3.5 h-3.5" />
              ) : (
                <Expand className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
      )}

      {/* Main SVG Viewport */}
      <div
        className={`relative flex-1 overflow-hidden ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Top-left View Label Badge */}
        <div className="pointer-events-none absolute top-2.5 left-3 z-10 flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold tracking-wide border ${
              isLight
                ? 'bg-white/90 border-slate-300 text-slate-700'
                : 'bg-slate-900/85 border-slate-700 text-slate-200'
            }`}
          >
            {geom.label}
          </span>
          {geom.isSchematic && (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
              SCHEMATIC / NOT TO SCALE
            </span>
          )}
        </div>

        {/* Top-right Zoom readout */}
        <div className="pointer-events-none absolute top-2.5 right-3 z-10">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
              isLight
                ? 'bg-white/90 border-slate-300 text-slate-600'
                : 'bg-slate-900/85 border-slate-700 text-slate-400'
            }`}
          >
            {(zoom * 100).toFixed(0)}% | GRID {gridStep}mm
          </span>
        </div>

        {/* Invalid Geometry Overlay */}
        {hasErrors && (
          <div className="absolute inset-x-4 top-11 z-20 rounded-md border border-red-500/50 bg-red-950/90 text-red-100 px-3 py-2 text-xs shadow-lg flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Invalid Geometry — Retaining Last Valid Preview
              </div>
              <ul className="mt-0.5 list-disc list-inside text-[11px] text-red-200">
                {validationIssues
                  .filter((i) => i.severity === 'error')
                  .slice(0, 3)
                  .map((err, i) => (
                    <li key={i}>{err.message}</li>
                  ))}
              </ul>
            </div>
          </div>
        )}

        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          viewBox={activeVb}
          className="w-full h-full select-none"
          style={{ backgroundColor: colors.bg }}
        >
          <defs>
            <marker
              id="dim-arrow-end"
              markerWidth="10"
              markerHeight="4.4"
              refX="10"
              refY="2.2"
              orient="auto"
            >
              <path d="M 0 0 L 10 2.2 L 0 4.4 L 1.8 2.2 z" fill={colors.dim} />
            </marker>
            <marker
              id="dim-arrow-start"
              markerWidth="10"
              markerHeight="4.4"
              refX="0"
              refY="2.2"
              orient="auto"
            >
              <path d="M 10 0 L 0 2.2 L 10 4.4 L 8.2 2.2 z" fill={colors.dim} />
            </marker>
          </defs>

          {/* Engineering Grid */}
          {options.showGrid && (
            <g>
              {gridLines.xs.map((x) => (
                <line
                  key={`gx-${x}`}
                  x1={x}
                  y1={vbY - vbH}
                  x2={x}
                  y2={vbY + vbH * 2}
                  stroke={x === 0 ? colors.gridMajor : colors.gridMinor}
                  strokeWidth={x === 0 ? thinStroke * 1.1 : thinStroke * 0.55}
                />
              ))}
              {gridLines.ys.map((y) => (
                <line
                  key={`gy-${y}`}
                  x1={vbX - vbW}
                  y1={y}
                  x2={vbX + vbW * 2}
                  y2={y}
                  stroke={y === 0 ? colors.gridMajor : colors.gridMinor}
                  strokeWidth={y === 0 ? thinStroke * 1.1 : thinStroke * 0.55}
                />
              ))}
            </g>
          )}

          {/* Centerlines */}
          {options.showCenterlines && (
            <g>
              {geom.centerlines.map((c, idx) => (
                <line
                  key={`cl-${idx}`}
                  x1={c.x1}
                  y1={-c.y1}
                  x2={c.x2}
                  y2={-c.y2}
                  stroke={colors.centerline}
                  strokeWidth={centerStroke}
                  strokeDasharray={`${8 * u} ${2.5 * u} ${1.6 * u} ${2.5 * u}`}
                />
              ))}
              {geom.centerArcs.map((a, idx) => (
                <path
                  key={`ca-${idx}`}
                  d={svgArcD(a)}
                  fill="none"
                  stroke={colors.centerline}
                  strokeWidth={centerStroke}
                  strokeDasharray={`${8 * u} ${2.5 * u} ${1.6 * u} ${2.5 * u}`}
                />
              ))}
              {geom.centerCircles.map((c, idx) => (
                <circle
                  key={`cc-${idx}`}
                  cx={c.cx}
                  cy={-c.cy}
                  r={c.r}
                  fill="none"
                  stroke={colors.centerline}
                  strokeWidth={centerStroke}
                  strokeDasharray={`${8 * u} ${2.5 * u} ${1.6 * u} ${2.5 * u}`}
                />
              ))}
            </g>
          )}

          {/* Hidden Lines */}
          <g>
            {geom.hiddenLines.map((l, idx) => (
              <line
                key={`hl-${idx}`}
                x1={l.x1}
                y1={-l.y1}
                x2={l.x2}
                y2={-l.y2}
                stroke={colors.hidden}
                strokeWidth={thinStroke * 1.05}
                strokeDasharray={`${3.5 * u} ${2.2 * u}`}
              />
            ))}
            {geom.hiddenCircles.map((c, idx) => (
              <circle
                key={`hc-${idx}`}
                cx={c.cx}
                cy={-c.cy}
                r={c.r}
                fill="none"
                stroke={colors.hidden}
                strokeWidth={thinStroke * 0.95}
                strokeDasharray={`${3.5 * u} ${2.2 * u}`}
              />
            ))}
          </g>

          {/* Simplified Thread Representation */}
          {options.showThreads && (
            <g>
              {geom.threads.map((t, idx) => {
                const len = Math.hypot(t.pEnd.x - t.pStart.x, t.pEnd.y - t.pStart.y);
                const crestCount = Math.min(45, Math.max(4, Math.floor(len / Math.max(1.5, t.pitch))));
                const step = len / crestCount;
                const ticks = [];
                for (let k = 1; k < crestCount; k++) {
                  const s = k * step;
                  const px = t.pStart.x + t.ux * s;
                  const py = t.pStart.y + t.uy * s;
                  ticks.push(
                    <line
                      key={`th-tick-${idx}-${k}`}
                      x1={px - t.nx * t.minorRadius}
                      y1={-(py - t.ny * t.minorRadius)}
                      x2={px + t.nx * t.minorRadius}
                      y2={-(py + t.ny * t.minorRadius)}
                      stroke={colors.thread}
                      strokeOpacity={0.45}
                      strokeWidth={thinStroke * 0.6}
                    />
                  );
                }
                return (
                  <g key={`th-${idx}`}>
                    {/* Root lines */}
                    <line
                      x1={t.pStart.x + t.nx * t.minorRadius}
                      y1={-(t.pStart.y + t.ny * t.minorRadius)}
                      x2={t.pEnd.x + t.nx * t.minorRadius}
                      y2={-(t.pEnd.y + t.ny * t.minorRadius)}
                      stroke={colors.thread}
                      strokeWidth={thinStroke * 0.95}
                    />
                    <line
                      x1={t.pStart.x - t.nx * t.minorRadius}
                      y1={-(t.pStart.y - t.ny * t.minorRadius)}
                      x2={t.pEnd.x - t.nx * t.minorRadius}
                      y2={-(t.pEnd.y - t.ny * t.minorRadius)}
                      stroke={colors.thread}
                      strokeWidth={thinStroke * 0.95}
                    />
                    {/* Thread runout termination line */}
                    <line
                      x1={t.pEnd.x - t.nx * t.majorRadius}
                      y1={-(t.pEnd.y - t.ny * t.majorRadius)}
                      x2={t.pEnd.x + t.nx * t.majorRadius}
                      y2={-(t.pEnd.y + t.ny * t.majorRadius)}
                      stroke={colors.outline}
                      strokeWidth={thinStroke * 1.1}
                    />
                    {ticks}
                  </g>
                );
              })}
            </g>
          )}

          {/* Visible Solid Outlines */}
          <g>
            {geom.outlines.map((l, idx) => (
              <line
                key={`ol-${idx}`}
                x1={l.x1}
                y1={-l.y1}
                x2={l.x2}
                y2={-l.y2}
                stroke={colors.outline}
                strokeWidth={outlineStroke}
                strokeLinecap="round"
              />
            ))}
            {geom.outlineArcs.map((a, idx) => (
              <path
                key={`oa-${idx}`}
                d={svgArcD(a)}
                fill="none"
                stroke={colors.outline}
                strokeWidth={outlineStroke}
                strokeLinecap="round"
              />
            ))}
            {geom.outlineCircles.map((c, idx) => (
              <circle
                key={`oc-${idx}`}
                cx={c.cx}
                cy={-c.cy}
                r={c.r}
                fill="none"
                stroke={colors.outline}
                strokeWidth={outlineStroke}
              />
            ))}
          </g>

          {/* Engineering Dimensions */}
          {options.showDimensions && (
            <g>{geom.dimensions.map((d, i) => renderDimension(d, i))}</g>
          )}
        </svg>

        {/* Bottom Engineering Title Block & Provisional Notes Strip */}
        {options.showAnnotations && !hideTitleBlock && (
          <div
            className={`pointer-events-auto absolute bottom-2 left-2 right-2 z-10 rounded border text-[10px] shadow-sm backdrop-blur-sm ${
              isLight
                ? 'bg-white/95 border-slate-300 text-slate-800'
                : 'bg-[#0f1722]/92 border-slate-700 text-slate-200'
            }`}
          >
            <div className="grid grid-cols-2 md:grid-cols-6 divide-x divide-slate-300/40 dark:divide-slate-700/70">
              <div className="p-1.5 col-span-2 md:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold tracking-wider text-[10px] text-[#1E3A5F] dark:text-sky-400">
                    DEEPIKA ENGINEERING
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold text-[9px]">
                    PROTOTYPE — NOT FOR MANUFACTURE
                  </span>
                </div>
                <div className="font-semibold truncate mt-0.5">{titleBlock.productName}</div>
                <div className="text-[9px] opacity-75 truncate">
                  {notes[0] ?? 'All dimensions in MM.'} | Tol: {tolerances.lengthTol}
                </div>
              </div>
              <div className="p-1.5">
                <div className="text-[9px] opacity-65">DWG NO / REV</div>
                <div className="font-mono font-semibold truncate">{titleBlock.drawingNumber}</div>
                <div className="font-mono text-[9px]">
                  REV {titleBlock.drawingRevision} ({titleBlock.status})
                </div>
              </div>
              <div className="p-1.5">
                <div className="text-[9px] opacity-65">MATERIAL / FINISH</div>
                <div className="font-semibold truncate">{materialGrade}</div>
                <div className="truncate text-[9px] opacity-80">{surfaceFinish}</div>
              </div>
              <div className="p-1.5 hidden md:block">
                <div className="text-[9px] opacity-65">UNITS / SCALE</div>
                <div className="font-mono font-semibold">{titleBlock.units}</div>
                <div className="text-[9px] opacity-80">{titleBlock.scaleLabel}</div>
              </div>
              <div className="p-1.5 hidden md:block">
                <div className="text-[9px] opacity-65">DRAWN / DATE</div>
                <div className="truncate font-medium">{titleBlock.drawnBy}</div>
                <div className="font-mono text-[9px] opacity-80">{titleBlock.drawingDate}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
