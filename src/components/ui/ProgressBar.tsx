import { cn } from '@/lib/utils/cn';

/** Acompaña a un texto que ya dice lo mismo. Sin porcentaje conserva el hueco. */
export function ProgressBar({
  percent,
  className,
}: {
  percent: number | null;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'h-1 overflow-hidden rounded-full',
        percent !== null && 'bg-white/5',
        className,
      )}
    >
      {percent !== null && (
        <div
          className="h-full rounded-full bg-[var(--accent-primary)]"
          style={{ width: `${percent}%` }}
        />
      )}
    </div>
  );
}
