import { ReactNode } from 'react';
import { StatCard } from '@/components/ui/StatCard';
import { formatMADFull } from '@/lib/moroccan-utils';

interface KPICardProps {
  title: string;
  value: string;
  /** If provided, shown as the full amount ("184 250,00 DH") */
  valueAsNumber?: number;
  /** Percentage change, shown green/red in the footer */
  change?: number;
  /** Shown in the footer when there is no change to report */
  changeLabel?: string;
  /** Values for the small trend line (oldest first) */
  trend?: number[];
  /** Kept for compatibility; the card design has no icon */
  icon?: ReactNode;
  iconBg?: string;
}

/** Dashboard KPI card, drawn with the shared StatCard design. */
export const KPICard = ({ title, value, valueAsNumber, change, changeLabel, trend }: KPICardProps) => {
  const hasChange = change !== undefined && change !== 0;
  const delta = hasChange
    ? `${change > 0 ? '+' : ''}${change.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}%`
    : changeLabel;
  const tone = !hasChange ? 'neutral' : change > 0 ? 'positive' : 'negative';

  return (
    <StatCard
      label={title}
      value={valueAsNumber !== undefined ? formatMADFull(valueAsNumber) : value}
      money={valueAsNumber !== undefined}
      delta={delta}
      deltaTone={tone}
      trend={trend}
      title={hasChange ? changeLabel : undefined}
      className="animate-fade-in"
    />
  );
};
