import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type StatTone = 'positive' | 'negative' | 'neutral';

interface StatCardProps {
  /** Small grey label at the top ("CA du mois") */
  label: string;
  /** Main value ("184 250 DH", 23...) */
  value: ReactNode;
  /** Money values shrink to fit narrow cards instead of wrapping */
  money?: boolean;
  /** Footer text on the left ("+12,4%", "-8", "CNSS OK") */
  delta?: ReactNode;
  deltaTone?: StatTone;
  /** Optional values for the small trend line on the right (oldest first) */
  trend?: number[];
  title?: string;
  className?: string;
  /** Extra lines under the footer (e.g. a per-bank breakdown) */
  children?: ReactNode;
  /** Makes the whole card a link-like button */
  onClick?: () => void;
}

const toneClass: Record<StatTone, string> = {
  positive: 'text-success',
  negative: 'text-destructive',
  neutral: 'text-muted-foreground',
};

/** Small trend line, drawn in the primary colour. Hidden when there is nothing to show. */
const Sparkline = ({ values }: { values: number[] }) => {
  if (values.length < 2) return null;
  const w = 88;
  const h = 24;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="min-w-0 max-w-[55%] h-auto text-primary" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

/**
 * KPI card: label, large value, then a footer with a coloured change on the
 * left and a trend line on the right. Used for the stat rows across the app.
 */
export const StatCard = ({ label, value, money, delta, deltaTone = 'positive', trend, title, className, children, onClick }: StatCardProps) => (
  <div
    className={cn('stat-card', onClick && 'cursor-pointer transition-colors hover:border-primary/30', className)}
    title={title}
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
  >
    <p className="text-[13px] sm:text-[15px] text-muted-foreground leading-snug break-words sm:truncate">{label}</p>
    <div className="stat-text mt-2">
      <p className={cn('stat-value text-foreground', money && 'stat-value-money')}>{value}</p>
    </div>
    {(delta !== undefined || (trend && trend.length > 1) || !children) && (
      <div className="mt-2 sm:mt-3 flex items-end justify-between gap-2 sm:gap-3 min-h-[24px]">
        <span className={cn('text-[13px] sm:text-[15px] font-medium leading-tight sm:leading-none min-w-0 sm:truncate', toneClass[deltaTone])}>{delta}</span>
        {trend && <Sparkline values={trend} />}
      </div>
    )}
    {children && <div className="mt-3 pt-3 border-t border-border space-y-1 text-xs text-muted-foreground">{children}</div>}
  </div>
);

/** Turns a percentage change into the footer text and colour ("+12,4%" green). */
export const percentDelta = (current: number, previous: number): { delta?: string; deltaTone: StatTone } => {
  if (!previous) return { delta: undefined, deltaTone: 'neutral' };
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  const text = `${pct > 0 ? '+' : ''}${pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}%`;
  return { delta: text, deltaTone: pct > 0 ? 'positive' : pct < 0 ? 'negative' : 'neutral' };
};
