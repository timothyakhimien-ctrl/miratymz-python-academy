import React from 'react';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  variant?: 'marketing' | 'form' | 'workspace';
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  variant = 'marketing',
  actions,
  className = '',
}: PageHeaderProps) {
  const isWorkspace = variant === 'workspace';
  const isForm = variant === 'form';

  return (
    <header
      className={[
        'border-b border-slate-200/80 bg-white',
        isWorkspace ? 'py-5' : isForm ? 'py-8 sm:py-10' : 'py-10 sm:py-14',
        className,
      ].join(' ')}
    >
      <div
        className={[
          'ui-container flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
          isForm ? 'max-w-2xl' : '',
        ].join(' ')}
      >
        <div className={isForm ? 'max-w-xl' : 'max-w-2xl'}>
          {eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 mb-2">
              {eyebrow}
            </p>
          )}
          <h1
            className={[
              'font-bold tracking-tight text-slate-900',
              isWorkspace
                ? 'text-xl sm:text-2xl'
                : isForm
                ? 'text-2xl sm:text-3xl'
                : 'text-3xl sm:text-4xl',
            ].join(' ')}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>
    </header>
  );
}
