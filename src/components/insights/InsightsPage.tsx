import { useState, useMemo } from 'react';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { formatINR } from '../../utils/formatCurrency';
import { calculatePlanOptimizer, getCostPerPerson } from '../../utils/optimizer';
import { getRenewalsForMonth } from '../../utils/dates';
import LetterAvatar from '../ui/LetterAvatar';
import Badge from '../ui/Badge';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  TrendingDown,
  Users,
  Calendar,
  Clock,
  PiggyBank,
  RotateCw,
  Sparkles,
} from 'lucide-react';

const CATEGORY_COLORS: Record<string, string> = {
  OTT: '#6366f1', // Indigo
  Music: '#ec4899', // Pink
  Cloud: '#06b6d4', // Cyan
  Gym: '#10b981', // Emerald
  Education: '#f59e0b', // Amber
  Other: '#64748b', // Slate
};

export default function InsightsPage() {
  const { subs } = useSubscriptions();
  const [animationKey, setAnimationKey] = useState(0);

  // Monthly equivalent spend
  const totalMonthlySpend = useMemo(() => {
    return subs.reduce((sum, s) => {
      if (s.billingCycle === 'monthly') return sum + s.amount;
      if (s.billingCycle === 'quarterly') return sum + s.amount / 3;
      if (s.billingCycle === 'yearly') return sum + s.amount / 12;
      return sum;
    }, 0);
  }, [subs]);

  const costPerDay = Math.round(totalMonthlySpend / 30);
  const costPerWeek = Math.round(costPerDay * 7);
  const annualRunRate = Math.round(totalMonthlySpend * 12);

  // 12-Month spend projection
  const monthlyProjectionData = useMemo(() => {
    const data: Array<{ month: string; amount: number }> = [];
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    for (let i = 0; i < 12; i++) {
      const targetDate = new Date(currentYear, currentMonth + i, 1, 12, 0, 0);
      const y = targetDate.getFullYear();
      const m = targetDate.getMonth();
      const renewals = getRenewalsForMonth(subs, y, m);

      let total = 0;
      for (const [, sList] of renewals.entries()) {
        for (const s of sList) {
          total += s.amount;
        }
      }

      const label = targetDate.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      data.push({ month: label, amount: total });
    }
    return data;
  }, [subs]);

  // Category donut chart data
  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of subs) {
      let monthly = s.amount;
      if (s.billingCycle === 'quarterly') monthly = s.amount / 3;
      if (s.billingCycle === 'yearly') monthly = s.amount / 12;
      map[s.category] = (map[s.category] ?? 0) + monthly;
    }

    return Object.entries(map).map(([name, value]) => ({
      name,
      value: Math.round(value),
    }));
  }, [subs]);

  // Rarely used savings opportunities
  const rarelyUsedSubs = useMemo(() => {
    return subs.filter(s => s.rarelyUsed);
  }, [subs]);

  const rarelyUsedMonthlySavings = useMemo(() => {
    return rarelyUsedSubs.reduce((sum, s) => {
      if (s.billingCycle === 'monthly') return sum + s.amount;
      if (s.billingCycle === 'quarterly') return sum + s.amount / 3;
      if (s.billingCycle === 'yearly') return sum + s.amount / 12;
      return sum;
    }, 0);
  }, [rarelyUsedSubs]);

  // Plan optimizer items
  const optimizerResults = useMemo(() => {
    return subs
      .map(s => ({
        sub: s,
        result: calculatePlanOptimizer(s),
      }))
      .filter(item => item.result !== null);
  }, [subs]);

  // Shared plans
  const sharedPlans = useMemo(() => {
    return subs.filter(s => (s.shareCount || 1) > 1);
  }, [subs]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Spending Insights & Opportunities
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Projections, category breakdown, annual plan optimizer, and split-cost metrics.
        </p>
      </div>

      {/* KPI Cards: Cost per Day, Cost per Week, Monthly, Annual */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock size={16} className="text-indigo-600 dark:text-indigo-400" />
            Cost Per Day
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatINR(costPerDay)}
          </p>
          <p className="text-[11px] text-slate-400">average daily run</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Calendar size={16} className="text-indigo-600 dark:text-indigo-400" />
            Cost Per Week
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatINR(costPerWeek)}
          </p>
          <p className="text-[11px] text-slate-400">average weekly run</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <TrendingDown size={16} className="text-indigo-600 dark:text-indigo-400" />
            Monthly Equivalent
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatINR(Math.round(totalMonthlySpend))}
          </p>
          <p className="text-[11px] text-slate-400">across all {subs.length} active subs</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <PiggyBank size={16} className="text-indigo-600 dark:text-indigo-400" />
            Annual Spend Run Rate
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatINR(annualRunRate)}
          </p>
          <p className="text-[11px] text-slate-400">projected 12-month total</p>
        </div>
      </div>

      {/* Charts Section Header with Replay Animation button */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pt-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <span>Visual Spending Analytics</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Sparkles size={12} />
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dynamic animated projections and category allocation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAnimationKey(k => k + 1)}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition active:scale-95 cursor-pointer"
          title="Replay chart animations"
        >
          <RotateCw size={13} className="text-indigo-600 dark:text-indigo-400" />
          <span>Replay Animations</span>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 12-Month Projection Bar Chart */}
        <div className="animate-chart-in rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                12-Month Spend Projection
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                Expected auto-debit total by month factoring in quarterly and yearly renewals.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              Animated Projection
            </span>
          </div>

          <div className="h-68 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                key={`bar-chart-${animationKey}`}
                data={monthlyProjectionData}
                margin={{ top: 15, right: 10, left: -15, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="spendProjectionGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity={1} />
                    <stop offset="100%" stopColor="#818cf8" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(99, 102, 241, 0.08)', radius: 6 }}
                  formatter={(value: unknown) => [formatINR(Number(value) || 0), 'Renewal Total']}
                  contentStyle={{
                    borderRadius: '16px',
                    backgroundColor: '#0f172a',
                    color: '#fff',
                    border: '1px solid #334155',
                    fontSize: '12px',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
                  }}
                />
                <Bar
                  dataKey="amount"
                  fill="url(#spendProjectionGrad)"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={true}
                  animationBegin={120}
                  animationDuration={1300}
                  animationEasing="ease-out"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Donut Chart */}
        <div className="animate-chart-in rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Spend by Category
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                Monthly equivalent allocation
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              Live Donut
            </span>
          </div>

          {categoryData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              No subscription data available
            </div>
          ) : (
            <div className="relative h-68 w-full">
              {/* Animated Center Total Badge */}
              <div className="pointer-events-none absolute inset-0 mb-6 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Monthly Total
                </span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {formatINR(Math.round(totalMonthlySpend))}
                </span>
              </div>

              <ResponsiveContainer width="100%" height="100%">
                <PieChart key={`pie-chart-${animationKey}`}>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={4}
                    dataKey="value"
                    isAnimationActive={true}
                    animationBegin={180}
                    animationDuration={1400}
                    animationEasing="ease-out"
                  >
                    {categoryData.map(entry => (
                      <Cell
                        key={`cell-${entry.name}`}
                        fill={CATEGORY_COLORS[entry.name] || '#94a3b8'}
                        className="transition-opacity duration-300 hover:opacity-80 cursor-pointer"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => [formatINR(Number(val) || 0), 'Monthly']}
                    contentStyle={{
                      borderRadius: '16px',
                      backgroundColor: '#0f172a',
                      color: '#fff',
                      border: '1px solid #334155',
                      fontSize: '12px',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
                    }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Savings Opportunities */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Savings Opportunities
        </h2>

        {/* Rarely Used Subscriptions */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-amber-500" size={20} />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Rarely-Used Subscriptions
              </h3>
            </div>
            {rarelyUsedSubs.length > 0 && (
              <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Save up to {formatINR(Math.round(rarelyUsedMonthlySavings * 12))}/year
              </span>
            )}
          </div>

          {rarelyUsedSubs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No subscriptions marked as rarely used. Mark subscriptions you seldom use to see how much you could save by cancelling them.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {rarelyUsedSubs.map(s => {
                let monthly = s.amount;
                if (s.billingCycle === 'quarterly') monthly = s.amount / 3;
                if (s.billingCycle === 'yearly') monthly = s.amount / 12;
                const yearly = monthly * 12;

                return (
                  <div key={s.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <LetterAvatar name={s.name} logoUrl={s.logoUrl} size="sm" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                        <p className="text-xs text-slate-500">
                          {formatINR(s.amount)}/{s.billingCycle} • {s.paymentMethod}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-red-600 dark:text-red-400">
                        +{formatINR(Math.round(monthly))}/mo
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatINR(Math.round(yearly))}/year potential savings
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Plan Optimizer */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-2">
            <PiggyBank className="text-emerald-500" size={20} />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Annual Plan Optimizer
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Compare 12 months of monthly renewals vs annual plan pricing to optimize plan selection.
          </p>

          {optimizerResults.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              To compare plans, add an optional "Yearly Plan Price" in the subscription edit drawer.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {optimizerResults.map(({ sub, result }) => {
                if (!result) return null;
                const badgeVariant =
                  result.status === 'yearly-saves'
                    ? 'success'
                    : result.status === 'monthly-cheaper'
                    ? 'warning'
                    : 'default';

                return (
                  <div key={sub.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <LetterAvatar name={sub.name} logoUrl={sub.logoUrl} size="sm" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {sub.name}
                          </span>
                          <Badge variant={badgeVariant}>{result.message}</Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          Current: {formatINR(result.fullPrice)}/{sub.billingCycle} (12 mo = {formatINR(result.annualMonthlyCost)}) vs Yearly: {formatINR(result.yearlyPlanPrice)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cost Per Person (Share Count) */}
        {sharedPlans.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 mb-4">
              <Users className="text-indigo-600 dark:text-indigo-400" size={20} />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Family & Shared Plan Split
              </h3>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {sharedPlans.map(s => {
                const { monthly, cycle } = getCostPerPerson(s);
                return (
                  <div key={s.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <LetterAvatar name={s.name} logoUrl={s.logoUrl} size="sm" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                        <p className="text-xs text-slate-500">
                          Total: {formatINR(s.amount)}/{s.billingCycle} split with {s.shareCount} people
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {formatINR(monthly)}/person/mo
                      </p>
                      <p className="text-[11px] text-slate-500">
                        ({formatINR(cycle)} per billing cycle)
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

