import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string;
  sub?: string;
  icon?: ReactNode;
  trend?: string;
  badgeType?: 'mint' | 'peach' | 'circle' | 'sky';
  accent?: boolean;
}

export default function KpiCard({
  label,
  value,
  sub,
  icon,
  trend,
  badgeType = 'mint',
}: Props) {
  const badgeStyles = {
    mint: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    peach: 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
    circle: 'border-2 border-slate-900 text-slate-900 dark:border-white dark:text-white',
    sky: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  };

  return (
    <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </p>
        {icon && (
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${badgeStyles[badgeType]}`}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3">
        <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {value}
        </p>

        <div className="mt-1.5 flex items-center gap-2">
          {trend && (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              {trend}
            </span>
          )}
          {sub && (
            <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
              {sub}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
