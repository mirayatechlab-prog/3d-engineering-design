import React from 'react';
import { Home } from 'lucide-react';

export type ViewCubePreset =
  | 'front'
  | 'back'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'isometric';

interface ViewCube3DProps {
  /** CSS matrix3d string derived from inverse Three.js camera rotation */
  matrix3d: string;
  activeLabel: string;
  onSelectPreset: (preset: ViewCubePreset) => void;
}

export const ViewCube3D: React.FC<ViewCube3DProps> = ({
  matrix3d,
  activeLabel,
  onSelectPreset,
}) => {
  const half = 22; // 44px cube

  const faceBase =
    'absolute inset-0 flex items-center justify-center text-[8.5px] font-bold tracking-wider select-none border border-slate-400/50 bg-slate-800/85 hover:bg-[#1E3A5F] hover:text-white text-slate-200 transition-colors cursor-pointer backface-visible';

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectPreset('isometric')}
          title="Isometric Home View"
          className="p-1 rounded bg-slate-900/85 border border-slate-700 hover:border-sky-400 text-sky-300 hover:text-white cursor-pointer transition-colors"
        >
          <Home className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 py-0.5 rounded bg-slate-900/85 border border-slate-700 text-[9px] font-mono font-semibold text-slate-200">
          {activeLabel}
        </span>
      </div>

      {/* 3D Perspective Cube */}
      <div
        className="relative flex items-center justify-center"
        style={{
          width: `${half * 2 + 16}px`,
          height: `${half * 2 + 16}px`,
          perspective: '260px',
        }}
      >
        <div
          style={{
            width: `${half * 2}px`,
            height: `${half * 2}px`,
            position: 'relative',
            transformStyle: 'preserve-3d',
            transform: matrix3d,
          }}
        >
          {/* FRONT (+Z) */}
          <button
            type="button"
            onClick={() => onSelectPreset('front')}
            className={faceBase}
            style={{ transform: `translateZ(${half}px)` }}
            title="Front View"
          >
            FRONT
          </button>
          {/* BACK (-Z) */}
          <button
            type="button"
            onClick={() => onSelectPreset('back')}
            className={faceBase}
            style={{ transform: `rotateY(180deg) translateZ(${half}px)` }}
            title="Back View"
          >
            BACK
          </button>
          {/* RIGHT (+X) */}
          <button
            type="button"
            onClick={() => onSelectPreset('right')}
            className={faceBase}
            style={{ transform: `rotateY(90deg) translateZ(${half}px)` }}
            title="Right View"
          >
            RIGHT
          </button>
          {/* LEFT (-X) */}
          <button
            type="button"
            onClick={() => onSelectPreset('left')}
            className={faceBase}
            style={{ transform: `rotateY(-90deg) translateZ(${half}px)` }}
            title="Left View"
          >
            LEFT
          </button>
          {/* TOP (+Y) */}
          <button
            type="button"
            onClick={() => onSelectPreset('top')}
            className={faceBase}
            style={{ transform: `rotateX(90deg) translateZ(${half}px)` }}
            title="Top View"
          >
            TOP
          </button>
          {/* BOTTOM (-Y) */}
          <button
            type="button"
            onClick={() => onSelectPreset('bottom')}
            className={faceBase}
            style={{ transform: `rotateX(-90deg) translateZ(${half}px)` }}
            title="Bottom View"
          >
            BTM
          </button>
        </div>
      </div>

      {/* XYZ Triad */}
      <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700/80 text-[9px] font-mono">
        <span className="text-red-400 font-bold">X</span>
        <span className="text-emerald-400 font-bold">Y</span>
        <span className="text-sky-400 font-bold">Z</span>
      </div>
    </div>
  );
};
