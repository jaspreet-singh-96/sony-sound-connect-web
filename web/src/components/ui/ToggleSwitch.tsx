import { useId } from 'react';

export interface ToggleSwitchProps {
  title: string;
  subtitle?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  compactLabel?: boolean;
}

export function ToggleSwitch({
  title,
  subtitle,
  checked,
  disabled = false,
  onChange,
  compactLabel = false,
}: ToggleSwitchProps) {
  const id = useId();

  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="flex flex-col gap-0.5 cursor-pointer">
        <span
          className={
            compactLabel
              ? 'text-[12px] text-gray-400'
              : 'text-[14px] font-medium text-gray-100'
          }
        >
          {title}
        </span>
        {subtitle && <span className="text-[12px] text-gray-400">{subtitle}</span>}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="toggle-switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  );
}
