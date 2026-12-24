import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'disconnect' | 'danger';
export type ButtonSize = 'md' | 'sm';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white hover:not-disabled:bg-accent-hover border-transparent',
  secondary:
    'bg-surface-elevated border-white/9 text-gray-100 hover:not-disabled:bg-white/8 hover:not-disabled:border-white/16',
  disconnect:
    'bg-surface-elevated border-white/16 text-gray-100 hover:not-disabled:bg-danger/16 hover:not-disabled:border-danger/40 hover:not-disabled:text-[#ff8a82]',
  danger:
    'bg-danger/16 border-danger/35 text-[#ff8a82] hover:not-disabled:bg-danger/28 hover:not-disabled:border-danger/55',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-[34px] px-[15px] py-2 text-[13px] rounded-[10px]',
  sm: 'min-h-[28px] px-2.5 py-1 text-[12px] rounded-[7px]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`appearance-none border font-medium whitespace-nowrap cursor-pointer transition-[background,border-color,opacity,color] duration-150 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:opacity-42 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
