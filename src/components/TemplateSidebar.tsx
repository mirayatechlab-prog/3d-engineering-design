import React, { useMemo, useState } from 'react';
import {
  Search,
  Star,
  Clock,
  FolderOpen,
  Layers,
  Sparkles,
  Trash2,
  HardDrive,
} from 'lucide-react';
import {
  ProductCategory,
  ProductId,
  SavedDrawingRecord,
} from '../types/engineering';
import {
  DEMO_PRESETS,
  DemoPreset,
  PRODUCT_TEMPLATES,
} from '../engine/templates';
import { ProductThumbnailSVG } from './ProductThumbnailSVG';

interface TemplateSidebarProps {
  activeProductId: ProductId;
  onSelectProduct: (id: ProductId) => void;
  onSelectDemo: (demo: DemoPreset) => void;
  savedDrawings: SavedDrawingRecord[];
  activeDrawingId: string;
  onLoadDrawing: (id: string) => void;
  onToggleFavourite: (id: string) => void;
  onDeleteDrawing: (id: string) => void;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Bolts',
  'Rods',
  'Clamps',
  'Nuts and Washers',
  'Foundation Fasteners',
];

export const TemplateSidebar: React.FC<TemplateSidebarProps> = ({
  activeProductId,
  onSelectProduct,
  onSelectDemo,
  savedDrawings,
  activeDrawingId,
  onLoadDrawing,
  onToggleFavourite,
  onDeleteDrawing,
}) => {
  const [tab, setTab] = useState<'templates' | 'saved' | 'favourites'>('templates');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PRODUCT_TEMPLATES.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  const filteredSaved = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedDrawings
      .filter((d) => (tab === 'favourites' ? d.favourite : true))
      .filter((d) => {
        if (!q) return true;
        const activeRev = d.revisions[d.activeRevisionIndex];
        return (
          d.name.toLowerCase().includes(q) ||
          activeRev?.titleBlock.drawingNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastModified.localeCompare(a.lastModified));
  }, [savedDrawings, tab, search]);

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#131c28] text-slate-900 dark:text-slate-100">
      {/* Top Switcher Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-200 dark:border-[#263344] text-[11px] font-medium">
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer transition-colors ${
            tab === 'templates'
              ? 'border-[#0D9488] text-[#1E3A5F] dark:text-teal-300 bg-slate-50 dark:bg-slate-800/40'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Templates
        </button>
        <button
          type="button"
          onClick={() => setTab('saved')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer transition-colors ${
            tab === 'saved'
              ? 'border-[#0D9488] text-[#1E3A5F] dark:text-teal-300 bg-slate-50 dark:bg-slate-800/40'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Saved ({savedDrawings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('favourites')}
          className={`flex items-center justify-center gap-1 py-2.5 border-b-2 cursor-pointer transition-colors ${
            tab === 'favourites'
              ? 'border-[#0D9488] text-[#1E3A5F] dark:text-teal-300 bg-slate-50 dark:bg-slate-800/40'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
          Favs
        </button>
      </div>

      {/* Search */}
      <div className="p-2.5 border-b border-slate-200 dark:border-[#263344]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === 'templates' ? 'Search product templates...' : 'Search drawings...'
            }
            className="w-full pl-8 pr-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f1722] text-xs focus:outline-none focus:border-[#0D9488]"
          />
        </div>
      </div>

      {tab === 'templates' ? (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2 py-0.5 rounded text-[10px] font-medium border cursor-pointer transition-colors ${
                  category === cat
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'bg-slate-50 dark:bg-[#0f1722] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Synthetic Demo Drawings */}
          <div className="rounded-md border border-teal-600/25 bg-teal-50/60 dark:bg-teal-950/20 p-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300 mb-1.5">
              <Sparkles className="w-3 h-3" />
              Synthetic Demo Drawings
            </div>
            <div className="grid grid-cols-1 gap-1">
              {DEMO_PRESETS.map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => onSelectDemo(demo)}
                  className="text-left px-2 py-1.5 rounded border border-teal-600/20 bg-white/80 dark:bg-[#0f1722]/90 hover:border-teal-500 transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                    {demo.label}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {demo.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Template Cards */}
          <div className="space-y-1.5">
            {filteredTemplates.map((tpl) => {
              const isSelected = tpl.id === activeProductId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onSelectProduct(tpl.id)}
                  className={`w-full text-left flex items-center gap-2.5 p-2 rounded-md border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#0D9488] bg-teal-50/70 dark:bg-teal-950/30 ring-1 ring-[#0D9488]/40'
                      : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f1722] hover:border-slate-400 dark:hover:border-slate-500'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded border flex items-center justify-center shrink-0 p-1 ${
                      isSelected
                        ? 'bg-white dark:bg-[#101722] border-teal-500/40 text-[#1E3A5F] dark:text-sky-400'
                        : 'bg-slate-50 dark:bg-[#101722] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <ProductThumbnailSVG
                      productId={tpl.id}
                      params={tpl.defaultParams}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold truncate">{tpl.shortName}</span>
                      {tpl.implementedLevel === 'preview' ? (
                        <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-medium shrink-0">
                          Preview
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-medium shrink-0">
                          Full
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {tpl.category}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded bg-slate-100 dark:bg-slate-800/70 text-[10px] text-slate-600 dark:text-slate-300">
            <HardDrive className="w-3.5 h-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>Stored locally in browser (no backend server).</span>
          </div>
          {filteredSaved.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No {tab === 'favourites' ? 'favourite ' : ''}saved drawings yet.
            </div>
          ) : (
            filteredSaved.map((rec) => {
              const rev = rec.revisions[rec.activeRevisionIndex] ?? rec.revisions[0];
              const isCurrent = rec.id === activeDrawingId;
              return (
                <div
                  key={rec.id}
                  className={`p-2 rounded-md border transition-colors ${
                    isCurrent
                      ? 'border-[#0D9488] bg-teal-50/60 dark:bg-teal-950/25'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f1722]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLoadDrawing(rec.id)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <FolderOpen className="w-3.5 h-3.5 text-[#1E3A5F] dark:text-sky-400 shrink-0" />
                        <span className="text-xs font-semibold truncate">{rec.name}</span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        {rev.titleBlock.drawingNumber} | Rev {rev.titleBlock.drawingRevision} (
                        {rev.titleBlock.status})
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFavourite(rec.id)}
                        className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer ${
                          rec.favourite ? 'text-amber-500' : 'text-slate-400'
                        }`}
                        title="Toggle Favourite"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </button>
                      {rev.titleBlock.status === 'DRAFT' && savedDrawings.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteDrawing(rec.id)}
                          className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                          title="Delete Draft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
