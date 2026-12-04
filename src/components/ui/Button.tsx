import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: 'primary' | 'secondary' | 'quiet';
  readonly icon?: ReactNode;
  readonly fullWidth?: boolean;
}

const VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'h-[40px] bg-primary text-on-primary hover:brightness-95 active:brightness-90',
  secondary:
    'h-[36px] bg-surface-container-lowest border border-outline text-on-surface hover:bg-surface-container-low',
  quiet: 'h-[32px] px-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low',
};

/** Buttons. Primary is safety yellow and appears once per screen. */
export function Button({
  variant = 'secondary',
  icon,
  fullWidth = false,
  className = '',
  children,
  type = 'button',
  ...rest
}: Readonly<ButtonProps>) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-sm px-md rounded-sm text-body-sm font-semibold whitespace-nowrap transition-[background-color,filter] disabled:cursor-wait disabled:opacity-60 ${VARIANTS[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
