import { useId } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T | null;
  disabled?: boolean;
  compact?: boolean;
  columns?: 2 | 3 | 4;
  onChange: (value: T) => void;
}

const GRID_COLS: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  disabled = false,
  compact = false,
  columns = 3,
  onChange,
}: SegmentedControlProps<T>) {
  const labelId = useId();

  return (
    <div className="flex flex-col gap-2.5">
      <div id={labelId} className="text-[12px] font-semibold tracking-[0.02em] text-gray-400">
        {label}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className={`grid ${GRID_COLS[columns]} gap-1 p-1 bg-black/32 border border-white/9 rounded-[12px]`}
      >
        {options.map((opt) => {
          const checked = !disabled && value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={`appearance-none border-0 rounded-[8px] font-medium cursor-pointer transition-[background,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:cursor-not-allowed ${
                compact ? 'py-[7px] px-2 text-[12px]' : 'py-[9px] px-2.5 text-[13px]'
              } ${
                checked
                  ? 'bg-surface-elevated text-gray-100 shadow-[0_2px_8px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.09)]'
                  : 'bg-transparent text-gray-400 hover:not-disabled:text-gray-100 hover:not-disabled:bg-white/4'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
