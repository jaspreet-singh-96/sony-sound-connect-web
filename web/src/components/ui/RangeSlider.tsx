import { useId, type CSSProperties } from 'react';

export interface RangeSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  displayValue?: string;
  ariaValueText?: string;
  ticks?: string[];
  onInput: (value: number) => void;
  onCommit?: (value: number) => void;
}

export function RangeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  disabled = false,
  displayValue,
  ariaValueText,
  ticks,
  onInput,
  onCommit,
}: RangeSliderProps) {
  const id = useId();
  const sliderStyle = {
    '--attr-min': String(min),
    '--attr-max': String(max),
    '--control-value': String(value),
  } as CSSProperties;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor={id}
          className="text-[12px] font-semibold tracking-[0.02em] text-gray-400"
        >
          {label}
        </label>
        <output
          htmlFor={id}
          className="font-mono text-[12px] font-semibold text-gray-100 bg-surface-elevated border border-white/9 rounded-[6px] px-2 py-0.5 min-w-[34px] text-center"
        >
          {displayValue ?? String(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="range-slider"
        style={sliderStyle}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={ariaValueText}
        disabled={disabled}
        onChange={(e) => onInput(Number(e.target.value))}
        onPointerUp={(e) => onCommit?.(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => {
          if (
            e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight' ||
            e.key === 'ArrowUp' ||
            e.key === 'ArrowDown' ||
            e.key === 'Home' ||
            e.key === 'End'
          ) {
            onCommit?.(Number((e.target as HTMLInputElement).value));
          }
        }}
      />
      {ticks && ticks.length > 0 && (
        <div className="flex justify-between text-[11px] text-gray-500 -mt-1.5" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}
