import React from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={[
        'rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center',
        className,
      ].join(' ')}
    >
      {icon && (
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-500">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({
  label = 'Loading...',
  className = '',
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'flex items-center justify-center gap-2.5 py-8 text-sm text-slate-500',
        className,
      ].join(' ')}
    >
      <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
      <span>{label}</span>
    </div>
  );
}

export interface InlineAlertProps {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const ALERT_STYLES: Record<
  NonNullable<InlineAlertProps['tone']>,
  { wrapper: string; icon: React.ReactNode }
> = {
  info: {
    wrapper: 'border-slate-200 bg-slate-50 text-slate-700',
    icon: <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />,
  },
  success: {
    wrapper: 'border-brand-200 bg-brand-50/80 text-brand-900',
    icon: <CheckCircle2 className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />,
  },
  warning: {
    wrapper: 'border-amber-200 bg-amber-50/80 text-amber-950',
    icon: <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />,
  },
  error: {
    wrapper: 'border-rose-200 bg-rose-50/80 text-rose-900',
    icon: <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />,
  },
};

export function InlineAlert({
  tone = 'info',
  title,
  children,
  className = '',
}: InlineAlertProps) {
  const style = ALERT_STYLES[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={[
        'flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed',
        style.wrapper,
        className,
      ].join(' ')}
    >
      {style.icon}
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
