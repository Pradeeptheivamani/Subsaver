import { useState } from 'react';
import type { BillingCycle, Category, PaymentMethod, SubscriptionDraft } from '../../types';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { setOnboarded } from '../../utils/storage';
import { todayString } from '../../utils/dates';
import { resolveBrandLogo } from '../../utils/brandLogo';
import LetterAvatar from '../ui/LetterAvatar';
import { Check, ArrowRight, ArrowLeft } from 'lucide-react';

interface PresetOption {
  name: string;
  category: Category;
  defaultCycle: BillingCycle;
  defaultMethod: PaymentMethod;
}

const POPULAR_SERVICES: PresetOption[] = [
  { name: 'Netflix', category: 'OTT', defaultCycle: 'monthly', defaultMethod: 'UPI AutoPay' },
  { name: 'Amazon Prime', category: 'OTT', defaultCycle: 'yearly', defaultMethod: 'Credit Card' },
  { name: 'JioHotstar', category: 'OTT', defaultCycle: 'quarterly', defaultMethod: 'UPI AutoPay' },
  { name: 'Spotify', category: 'Music', defaultCycle: 'monthly', defaultMethod: 'UPI AutoPay' },
  { name: 'YouTube Premium', category: 'OTT', defaultCycle: 'monthly', defaultMethod: 'UPI AutoPay' },
  { name: 'SonyLIV', category: 'OTT', defaultCycle: 'yearly', defaultMethod: 'UPI AutoPay' },
  { name: 'Zee5', category: 'OTT', defaultCycle: 'yearly', defaultMethod: 'Debit Card' },
  { name: 'Apple One', category: 'Cloud', defaultCycle: 'monthly', defaultMethod: 'Credit Card' },
  { name: 'Google One', category: 'Cloud', defaultCycle: 'monthly', defaultMethod: 'Credit Card' },
];

interface ConfigItem {
  name: string;
  category: Category;
  amount: number | '';
  billingCycle: BillingCycle;
  nextRenewal: string;
  paymentMethod: PaymentMethod;
}

interface Props {
  onComplete: () => void;
}

export default function OnboardingModal({ onComplete }: Props) {
  const { dispatch } = useSubscriptions();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [configList, setConfigList] = useState<ConfigItem[]>([]);

  const toggleSelect = (name: string) => {
    setSelectedNames(prev =>
      prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name],
    );
  };

  const handleSkip = () => {
    setOnboarded(true);
    onComplete();
  };

  const handleProceedToStep2 = () => {
    if (selectedNames.length === 0) {
      handleSkip();
      return;
    }
    const today = todayString();
    const items: ConfigItem[] = selectedNames.map(name => {
      const preset = POPULAR_SERVICES.find(s => s.name === name);
      return {
        name,
        category: preset ? preset.category : 'Other',
        amount: '',
        billingCycle: preset ? preset.defaultCycle : 'monthly',
        nextRenewal: today,
        paymentMethod: preset ? preset.defaultMethod : 'UPI AutoPay',
      };
    });
    setConfigList(items);
    setStep(2);
  };

  const updateItem = (index: number, field: keyof ConfigItem, value: unknown) => {
    setConfigList(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    for (const item of configList) {
      const numAmount = Number(item.amount);
      if (numAmount > 0 && item.nextRenewal) {
        const draft: SubscriptionDraft = {
          name: item.name,
          amount: numAmount,
          billingCycle: item.billingCycle,
          nextRenewal: item.nextRenewal,
          category: item.category,
          paymentMethod: item.paymentMethod,
          notes: '',
          rarelyUsed: false,
          isFreeTrial: false,
          trialEndDate: '',
          conversionAmount: 0,
          yearlyPlanPrice: 0,
          shareCount: 1,
          logoUrl: resolveBrandLogo(item.name).logoUrl,
        };
        dispatch({ type: 'add', payload: draft });
      }
    }
    setOnboarded(true);
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {step === 1 ? 'Welcome to SubSaver 👋' : 'Configure Your Subscriptions'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {step === 1
                ? 'Select any popular services you currently use, or skip to start clean.'
                : 'Enter your price and upcoming renewal date for each.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            Skip Setup
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 1 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {POPULAR_SERVICES.map(s => {
                const selected = selectedNames.includes(s.name);
                return (
                  <button
                    type="button"
                    key={s.name}
                    onClick={() => toggleSelect(s.name)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/20 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700'
                    }`}
                  >
                    <LetterAvatar name={s.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {s.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {s.category}
                      </p>
                    </div>
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        selected
                          ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                      }`}
                    >
                      {selected && <Check size={14} />}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <form id="onboarding-form" onSubmit={handleFinish} className="space-y-4">
              {configList.map((item, idx) => (
                <div
                  key={item.name}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <LetterAvatar name={item.name} size="sm" />
                    <span className="font-bold text-slate-900 dark:text-white">{item.name}</span>
                    <span className="text-xs text-slate-500">({item.category})</span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        placeholder="e.g. 649"
                        value={item.amount}
                        onChange={e => updateItem(idx, 'amount', e.target.value === '' ? '' : Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Billing Cycle
                      </label>
                      <select
                        value={item.billingCycle}
                        onChange={e => updateItem(idx, 'billingCycle', e.target.value as BillingCycle)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Next Renewal Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={item.nextRenewal}
                        onChange={e => updateItem(idx, 'nextRenewal', e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <ArrowLeft size={16} />
              Back
            </button>
          ) : (
            <div className="text-xs text-slate-500">
              {selectedNames.length} service{selectedNames.length === 1 ? '' : 's'} selected
            </div>
          )}

          <div className="flex items-center gap-3">
            {step === 1 ? (
              <button
                type="button"
                onClick={handleProceedToStep2}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
              >
                {selectedNames.length > 0 ? `Continue (${selectedNames.length})` : 'Skip Setup'}
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="submit"
                form="onboarding-form"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
              >
                Save & Start Tracking
                <Check size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

