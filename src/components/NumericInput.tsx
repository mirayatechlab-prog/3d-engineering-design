import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface NumericInputProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  hint?: string;
  error?: string;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  label,
  value,
  onChange,
  unit = 'mm',
  step = 1,
  min,
  max,
  disabled = false,
  hint,
  error,
}) => {
  const handleStep = (delta: number) => {
    if (disabled) return;
    const raw = (Number.isFinite(value) ? value : 0) + delta;
    const rounded = Math.round(raw * 1000) / 1000;
    if (min !== undefined && rounded < min) {
      onChange(min);
      return;
    }
    if (max !== undefined && rounded > max) {
      onChange(max);
      return;
    }
    onChange(rounded);
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">
          {label}
        </label>
        {hint && (
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
            {hint}
          </span>
        )}
      </div>
      <div
        className={`flex items-center rounded border bg-white dark:bg-[#0f1722] transition-colors ${
          error
            ? 'border-red-500 ring-1 ring-red-500/30'
            : 'border-slate-300 dark:border-slate-700 focus-within:border-[#0D9488]'
        } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <button
          type="button"
          tabIndex={-1}
          onClick={() => handleStep(-step)}
          className="px-1.5 py-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-r border-slate-200 dark:border-slate-700/70 cursor-pointer"
          aria-label={`Decrease ${label}`}
        >
          <Minus className="w-3 h-3" />
        </button>
        <input
          type="number"
          step="any"
          value={Number.isFinite(value) ? value : ''}
          disabled={disabled}
          onChange={(e) => {
            const parsed = e.target.value === '' ? NaN : parseFloat(e.target.value);
            onChange(parsed);
          }}
          className="w-full min-w-0 bg-transparent px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none text-right"
        />
        {unit && (
          <span className="px-1.5 text-[10px] font-mono text-slate-400 select-none">
            {unit}
          </span>
        )}
        <button
          type="button"
          tabIndex={-1}
          onClick={() => handleStep(step)}
          className="px-1.5 py-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-l border-slate-200 dark:border-slate-700/70 cursor-pointer"
          aria-label={`Increase ${label}`}
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
      {error && <p className="text-[10px] text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
