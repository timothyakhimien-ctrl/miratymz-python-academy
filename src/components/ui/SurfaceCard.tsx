import React from 'react';

export interface SurfaceCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'muted' | 'interactive';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES: Record<NonNullable<SurfaceCardProps['variant']>, string> = {
  default: 'bg-white border border-slate-200/90 shadow-xs',
  muted: 'bg-slate-50/90 border border-slate-200/80',
  interactive:
    'bg-white border border-slate-200/90 shadow-xs transition-colors duration-150 hover:border-brand-300 hover:bg-slate-50/40',
};

const PADDING_CLASSES: Record<NonNullable<SurfaceCardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function SurfaceCard({
  variant = 'default',
  padding = 'md',
  className = '',
  children,
  ...props
}: SurfaceCardProps) {
  return (
    <div
      className={[
        'rounded-xl',
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}
