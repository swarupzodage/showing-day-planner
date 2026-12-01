import type { ShowingStatus } from '@/lib/types';

interface StatusBadgeProps {
  status: ShowingStatus;
  score?: number;
  size?: 'sm' | 'md';
}

const STATUS_STYLES: Record<
  ShowingStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  good: {
    label: 'Good',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  fair: {
    label: 'Fair',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-500',
  },
  poor: {
    label: 'Poor',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
    dotClass: 'bg-rose-500',
  },
};

export function StatusBadge({ status, score, size = 'md' }: StatusBadgeProps) {
  const style = STATUS_STYLES[status];
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${padding} ${style.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dotClass}`} aria-hidden="true" />
      <span>{style.label}</span>
      {typeof score === 'number' && (
        <span className="opacity-75">· {score}</span>
      )}
    </span>
  );
}
