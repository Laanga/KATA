import { Panel } from '@/components/ui/Panel';
export function DistributionPanel({
  title,
  description,
  rows,
  total,
}: {
  title: string;
  description: string;
  rows: { label: string; count: number; color?: string }[];
  total: number;
}) {
  return (
    <Panel className="p-5 sm:p-6">
      <h2 className="kata-title-section">{title}</h2>
      <p className="kata-copy mt-2 mb-6">{description}</p>
      {total === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">
          Todavía no hay datos para este resumen.
        </p>
      ) : (
        <dl className="space-y-5">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
              <dt>{row.label}</dt>
              <dd className="tabular-nums shrink-0">
                {row.count}
                <span className="text-[var(--text-tertiary)] ml-2">
                  {Math.round((row.count / total) * 100)} %
                </span>
              </dd>
              <dd
                aria-hidden="true"
                className="col-span-2 h-2 rounded-full bg-white/5 overflow-hidden"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(row.count / total) * 100}%`,
                    backgroundColor: row.color || 'var(--accent-primary)',
                  }}
                />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}
