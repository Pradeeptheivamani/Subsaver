import type { PresetChip } from './SubscriptionFormDrawer';
import type { Subscription } from '../../types';
import { PRESET_CHIPS } from './SubscriptionFormDrawer';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { formatINR } from '../../utils/formatCurrency';
import LetterAvatar from '../ui/LetterAvatar';
import { Sparkles, Check, Plus } from 'lucide-react';

interface ServiceMarqueeProps {
  onSelectPreset: (preset: PresetChip) => void;
  onSelectExisting?: (sub: Subscription) => void;
}

export default function ServiceMarquee({ onSelectPreset, onSelectExisting }: ServiceMarqueeProps) {
  const { subs } = useSubscriptions();

  // Track items: 2x preset chips per track (18 items) to ensure wide coverage on all screens
  const trackItems = [...PRESET_CHIPS, ...PRESET_CHIPS];

  const handleItemClick = (chip: PresetChip) => {
    const existing = subs.find(s => s.name.toLowerCase().includes(chip.name.toLowerCase()));
    if (existing && onSelectExisting) {
      onSelectExisting(existing);
    } else {
      onSelectPreset(chip);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Header bar */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Sparkles size={12} />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Popular Services
          </h2>
          <span className="hidden sm:inline-block text-[11px] text-slate-400 dark:text-slate-500">
            • Click to quick-track
          </span>
        </div>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          Hover to inspect
        </span>
      </div>

      {/* Infinite Marquee Track with dual-track loop */}
      <div className="group/marquee relative w-full overflow-hidden rounded-2xl border border-indigo-100/80 bg-gradient-to-r from-indigo-50/70 via-purple-50/40 to-indigo-50/70 py-3 shadow-xs dark:border-indigo-900/40 dark:from-indigo-950/25 dark:via-purple-950/20 dark:to-indigo-950/25 backdrop-blur-md">
        {/* Left gradient mask */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 bottom-0 z-10 w-16 bg-gradient-to-r from-indigo-50/90 via-indigo-50/50 to-transparent dark:from-slate-900/60 dark:via-slate-900/30 to-transparent"
        />

        {/* Right gradient mask */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-0 z-10 w-16 bg-gradient-to-l from-indigo-50/90 via-indigo-50/50 to-transparent dark:from-slate-900/60 dark:via-slate-900/30 to-transparent"
        />

        {/* Wrapper containing two identical tracks for mathematically perfect infinite scrolling */}
        <div
          className="animate-infinite-marquee flex w-max will-change-transform select-none group-hover/marquee:[animation-play-state:paused]"
          style={{
            animation: 'marquee-infinite 16s linear infinite',
          }}
          role="region"
          aria-label="Popular subscriptions infinite marquee"
        >
          {/* Track 1 */}
          <div className="flex shrink-0 items-center gap-3.5 pr-3.5">
            {trackItems.map((chip, idx) => {
              const existing = subs.find(s => s.name.toLowerCase().includes(chip.name.toLowerCase()));
              const isTracked = !!existing;

              return (
                <button
                  key={`track1-${chip.name}-${idx}`}
                  type="button"
                  onClick={() => handleItemClick(chip)}
                  title={isTracked ? `View ${existing.name}` : `Quick track ${chip.name}`}
                  className={`group/card flex items-center gap-3 shrink-0 rounded-xl border bg-white/95 px-3.5 py-2.5 text-left shadow-2xs transition-all duration-200 cursor-pointer select-none hover:shadow-md hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-slate-800/90 ${
                    isTracked
                      ? 'border-emerald-300 dark:border-emerald-600/60 hover:border-emerald-400'
                      : 'border-slate-200 hover:border-indigo-400 dark:border-slate-700/80 dark:hover:border-indigo-400'
                  }`}
                >
                  <div className="shrink-0 transition-transform group-hover/card:scale-110">
                    <LetterAvatar name={chip.name} size="sm" />
                  </div>

                  <div className="min-w-[105px] max-w-[145px]">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {chip.name}
                    </p>
                    <p className="truncate text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                      {isTracked
                        ? `${formatINR(existing.amount)}/${existing.billingCycle.slice(0, 2)}`
                        : chip.tagline || chip.category}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isTracked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Check size={10} className="stroke-[2.5]" />
                        Tracked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 transition group-hover/card:bg-indigo-600 group-hover/card:text-white dark:bg-indigo-950/60 dark:text-indigo-400 dark:group-hover/card:bg-indigo-600 dark:group-hover/card:text-white">
                        <Plus size={10} className="stroke-[2.5]" />
                        Track
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Track 2 (Exact duplicate for seamless infinite handoff) */}
          <div className="flex shrink-0 items-center gap-3.5 pr-3.5" aria-hidden="true">
            {trackItems.map((chip, idx) => {
              const existing = subs.find(s => s.name.toLowerCase().includes(chip.name.toLowerCase()));
              const isTracked = !!existing;

              return (
                <button
                  key={`track2-${chip.name}-${idx}`}
                  type="button"
                  tabIndex={-1}
                  onClick={() => handleItemClick(chip)}
                  title={isTracked ? `View ${existing.name}` : `Quick track ${chip.name}`}
                  className={`group/card flex items-center gap-3 shrink-0 rounded-xl border bg-white/95 px-3.5 py-2.5 text-left shadow-2xs transition-all duration-200 cursor-pointer select-none hover:shadow-md hover:-translate-y-0.5 focus:outline-none dark:bg-slate-800/90 ${
                    isTracked
                      ? 'border-emerald-300 dark:border-emerald-600/60 hover:border-emerald-400'
                      : 'border-slate-200 hover:border-indigo-400 dark:border-slate-700/80 dark:hover:border-indigo-400'
                  }`}
                >
                  <div className="shrink-0 transition-transform group-hover/card:scale-110">
                    <LetterAvatar name={chip.name} size="sm" />
                  </div>

                  <div className="min-w-[105px] max-w-[145px]">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {chip.name}
                    </p>
                    <p className="truncate text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                      {isTracked
                        ? `${formatINR(existing.amount)}/${existing.billingCycle.slice(0, 2)}`
                        : chip.tagline || chip.category}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isTracked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Check size={10} className="stroke-[2.5]" />
                        Tracked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 transition group-hover/card:bg-indigo-600 group-hover/card:text-white dark:bg-indigo-950/60 dark:text-indigo-400 dark:group-hover/card:bg-indigo-600 dark:group-hover/card:text-white">
                        <Plus size={10} className="stroke-[2.5]" />
                        Track
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
