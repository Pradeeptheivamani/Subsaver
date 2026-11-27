import { useState, useEffect } from 'react';
import type { BillingCycle, Category, PaymentMethod, Subscription, SubscriptionDraft } from '../../types';
import { useSubscriptions } from '../../context/SubscriptionsContext';
import { todayString } from '../../utils/dates';
import { resolveBrandLogo } from '../../utils/brandLogo';
import DrawerOverlay from '../ui/DrawerOverlay';
import LetterAvatar from '../ui/LetterAvatar';

export interface PresetChip {
  name: string;
  category: Category;
  defaultCycle: BillingCycle;
  defaultMethod: PaymentMethod;
  tagline?: string;
}

export const PRESET_CHIPS: PresetChip[] = [
  { name: 'Netflix', category: 'OTT', defaultCycle: 'monthly', defaultMethod: 'UPI AutoPay', tagline: 'Movies & Series' },
  { name: 'Spotify', category: 'Music', defaultCycle: 'monthly', defaultMethod: 'UPI AutoPay', tagline: 'Music & Podcasts' },
  { name: 'JioHotstar', category: 'OTT', defaultCycle: 'quarterly', defaultMethod: 'UPI AutoPay', tagline: 'Sports & Shows' },
  { name: 'Amazon Prime', category: 'OTT', defaultCycle: 'yearly', defaultMethod: 'Credit Card', tagline: 'Video & Delivery' },
  { name: 'YouTube Premium', category: 'OTT', defaultCycle: 'monthly', defaultMethod: 'UPI AutoPay', tagline: 'Ad-free & Music' },
  { name: 'SonyLIV', category: 'OTT', defaultCycle: 'yearly', defaultMethod: 'UPI AutoPay', tagline: 'Originals & Live TV' },
  { name: 'Zee5', category: 'OTT', defaultCycle: 'yearly', defaultMethod: 'Debit Card', tagline: 'Blockbusters & TV' },
  { name: 'Apple One', category: 'Cloud', defaultCycle: 'monthly', defaultMethod: 'Credit Card', tagline: 'iCloud, TV+, Music' },
  { name: 'Google One', category: 'Cloud', defaultCycle: 'monthly', defaultMethod: 'Credit Card', tagline: 'Drive Storage' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  editingSub?: Subscription | null;
  initialPreset?: PresetChip | null;
  initialDate?: string;
}

export default function SubscriptionFormDrawer({ open, onClose, editingSub, initialPreset, initialDate }: Props) {
  const { dispatch } = useSubscriptions();

  const [name, setName] = useState('');
  const [amount, setAmount] = useState<number | ''>('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [nextRenewal, setNextRenewal] = useState(todayString());
  const [category, setCategory] = useState<Category>('OTT');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI AutoPay');
  const [notes, setNotes] = useState('');
  const [rarelyUsed, setRarelyUsed] = useState(false);

  // Free trial fields
  const [isFreeTrial, setIsFreeTrial] = useState(false);
  const [trialEndDate, setTrialEndDate] = useState(todayString());
  const [conversionAmount, setConversionAmount] = useState<number | ''>('');

  // Optimizer fields
  const [yearlyPlanPrice, setYearlyPlanPrice] = useState<number | ''>('');
  const [shareCount, setShareCount] = useState<number>(1);
  const [logoUrl, setLogoUrl] = useState<string>('');

  // Validation & Submit State
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset or fill form on open / editingSub change
  useEffect(() => {
    if (editingSub) {
      setName(editingSub.name);
      setAmount(editingSub.amount);
      setBillingCycle(editingSub.billingCycle);
      setNextRenewal(editingSub.nextRenewal);
      setCategory(editingSub.category);
      setPaymentMethod(editingSub.paymentMethod);
      setNotes(editingSub.notes || '');
      setRarelyUsed(editingSub.rarelyUsed || false);
      setIsFreeTrial(editingSub.isFreeTrial || false);
      setTrialEndDate(editingSub.trialEndDate || editingSub.nextRenewal);
      setConversionAmount(editingSub.conversionAmount || '');
      setYearlyPlanPrice(editingSub.yearlyPlanPrice || '');
      setShareCount(editingSub.shareCount || 1);
      setLogoUrl(editingSub.logoUrl || resolveBrandLogo(editingSub.name).logoUrl);
    } else if (initialPreset) {
      setName(initialPreset.name);
      setAmount('');
      setBillingCycle(initialPreset.defaultCycle);
      setNextRenewal(todayString());
      setCategory(initialPreset.category);
      setPaymentMethod(initialPreset.defaultMethod);
      setNotes('');
      setRarelyUsed(false);
      setIsFreeTrial(false);
      setTrialEndDate(todayString());
      setConversionAmount('');
      setYearlyPlanPrice('');
      setShareCount(1);
      setLogoUrl(resolveBrandLogo(initialPreset.name).logoUrl);
    } else {
      setName('');
      setAmount('');
      setBillingCycle('monthly');
      setNextRenewal(initialDate || todayString());
      setCategory('OTT');
      setPaymentMethod('UPI AutoPay');
      setNotes('');
      setRarelyUsed(false);
      setIsFreeTrial(false);
      setTrialEndDate(initialDate || todayString());
      setConversionAmount('');
      setYearlyPlanPrice('');
      setShareCount(1);
      setLogoUrl('');
    }
    setTouched({});
    setIsSubmitting(false);
  }, [editingSub, initialPreset, initialDate, open]);

  // Apply Preset Chip
  const applyPreset = (chip: PresetChip) => {
    setName(chip.name);
    setCategory(chip.category);
    setBillingCycle(chip.defaultCycle);
    setPaymentMethod(chip.defaultMethod);
    setLogoUrl(resolveBrandLogo(chip.name).logoUrl);
    setTouched(prev => ({ ...prev, name: true }));
  };

  // Inline Validation
  const errors: Record<string, string> = {};
  if (!name.trim()) {
    errors.name = 'Subscription name is required';
  }
  const numAmount = Number(amount);
  if (!amount || isNaN(numAmount) || numAmount <= 0) {
    errors.amount = 'Amount must be greater than 0';
  }
  if (!nextRenewal) {
    errors.nextRenewal = 'Next renewal date is required';
  }
  if (isFreeTrial && !trialEndDate) {
    errors.trialEndDate = 'Trial end date is required';
  }

  const isValid = Object.keys(errors).length === 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;

    setIsSubmitting(true);

    const resolved = resolveBrandLogo(name.trim());
    const finalLogoUrl = logoUrl || resolved.logoUrl;

    const draft: SubscriptionDraft = {
      name: name.trim(),
      amount: Number(amount),
      billingCycle,
      nextRenewal: isFreeTrial ? trialEndDate : nextRenewal,
      category,
      paymentMethod,
      notes: notes.trim(),
      rarelyUsed,
      isFreeTrial,
      trialEndDate: isFreeTrial ? trialEndDate : '',
      conversionAmount: isFreeTrial && conversionAmount ? Number(conversionAmount) : 0,
      yearlyPlanPrice: yearlyPlanPrice ? Number(yearlyPlanPrice) : 0,
      shareCount: Math.max(1, Number(shareCount) || 1),
      logoUrl: finalLogoUrl,
    };

    if (editingSub) {
      dispatch({
        type: 'update',
        payload: { ...draft, id: editingSub.id },
      });
    } else {
      dispatch({
        type: 'add',
        payload: draft,
      });
    }

    onClose();
  };

  return (
    <DrawerOverlay
      open={open}
      onClose={onClose}
      title={editingSub ? 'Edit Subscription' : 'Add Subscription'}
    >
      <form onSubmit={handleSubmit} className="space-y-5 pb-6">
        {/* Preset Chips (Only when adding new) */}
        {!editingSub && (
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Quick Add Presets (click to autofill)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_CHIPS.map(chip => (
                <button
                  type="button"
                  key={chip.name}
                  onClick={() => applyPreset(chip)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    name === chip.name
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  + {chip.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Name with Live Brand Logo Detection */}
        <div>
          <label htmlFor="sub-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Subscription Name *
          </label>
          <div className="mt-1 flex items-center gap-2.5">
            {name.trim() && (
              <div className="shrink-0" title={`Live detected brand logo for ${name.trim()}`}>
                <LetterAvatar name={name.trim()} logoUrl={logoUrl} size="md" />
              </div>
            )}
            <input
              id="sub-name"
              type="text"
              required
              placeholder="e.g. Netflix, Spotify, Notion, Coursera"
              value={name}
              onChange={e => {
                const val = e.target.value;
                setName(val);
                if (val.trim()) {
                  const resolved = resolveBrandLogo(val);
                  setLogoUrl(resolved.logoUrl);
                } else {
                  setLogoUrl('');
                }
              }}
              onBlur={() => setTouched(prev => ({ ...prev, name: true }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          {touched.name && errors.name && (
            <p className="mt-1 text-xs text-red-500">{errors.name}</p>
          )}
        </div>

        {/* Amount & Billing Cycle */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sub-amount" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Amount (₹) *
            </label>
            <input
              id="sub-amount"
              type="number"
              min="1"
              required
              placeholder="e.g. 649"
              value={amount}
              onChange={e => setAmount(e.target.value === '' ? '' : Number(e.target.value))}
              onBlur={() => setTouched(prev => ({ ...prev, amount: true }))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {touched.amount && errors.amount && (
              <p className="mt-1 text-xs text-red-500">{errors.amount}</p>
            )}
          </div>

          <div>
            <label htmlFor="sub-cycle" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Billing Cycle *
            </label>
            <select
              id="sub-cycle"
              value={billingCycle}
              onChange={e => setBillingCycle(e.target.value as BillingCycle)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
        </div>

        {/* Next Renewal Date */}
        <div>
          <label htmlFor="sub-renewal" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {isFreeTrial ? 'First Charge Date *' : 'Next Renewal Date *'}
          </label>
          <input
            id="sub-renewal"
            type="date"
            required
            value={isFreeTrial ? trialEndDate : nextRenewal}
            onChange={e => {
              if (isFreeTrial) {
                setTrialEndDate(e.target.value);
              } else {
                setNextRenewal(e.target.value);
              }
            }}
            onBlur={() => setTouched(prev => ({ ...prev, nextRenewal: true }))}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          {touched.nextRenewal && errors.nextRenewal && (
            <p className="mt-1 text-xs text-red-500">{errors.nextRenewal}</p>
          )}
        </div>

        {/* Category & Payment Method */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sub-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category
            </label>
            <select
              id="sub-category"
              value={category}
              onChange={e => setCategory(e.target.value as Category)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="OTT">OTT</option>
              <option value="Music">Music</option>
              <option value="Cloud">Cloud</option>
              <option value="Gym">Gym</option>
              <option value="Education">Education</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="sub-method" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Payment Method
            </label>
            <select
              id="sub-method"
              value={paymentMethod}
              onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="UPI AutoPay">UPI AutoPay</option>
              <option value="Credit Card">Credit Card</option>
              <option value="Debit Card">Debit Card</option>
              <option value="Direct">Direct</option>
            </select>
          </div>
        </div>

        {/* Free Trial Toggle Section */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={isFreeTrial}
              onChange={e => setIsFreeTrial(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Currently on a Free Trial
            </span>
          </label>

          {isFreeTrial && (
            <div className="mt-3 space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Trial End Date will be your first scheduled charge date.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Trial End Date *
                </label>
                <input
                  type="date"
                  required={isFreeTrial}
                  value={trialEndDate}
                  onChange={e => setTrialEndDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Price after trial ends (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 599 (leave blank if same as above)"
                  value={conversionAmount}
                  onChange={e => setConversionAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Plan Optimizer & Split Fields (Collapsible / Advanced) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sub-yearly-price" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Yearly Plan Price (₹, optional)
            </label>
            <input
              id="sub-yearly-price"
              type="number"
              min="0"
              placeholder="e.g. 2999"
              value={yearlyPlanPrice}
              onChange={e => setYearlyPlanPrice(e.target.value === '' ? '' : Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <p className="mt-0.5 text-[10px] text-slate-400">Used for annual savings optimizer</p>
          </div>

          <div>
            <label htmlFor="sub-shares" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Share Count (optional)
            </label>
            <input
              id="sub-shares"
              type="number"
              min="1"
              max="20"
              value={shareCount}
              onChange={e => setShareCount(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <p className="mt-0.5 text-[10px] text-slate-400">Number of people splitting the bill</p>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label htmlFor="sub-notes" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Notes (optional)
          </label>
          <textarea
            id="sub-notes"
            rows={2}
            placeholder="e.g. Billed to HDFC card, renewal reminder set"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        {/* Rarely used checkbox */}
        <div className="flex items-center gap-2">
          <input
            id="sub-rarely"
            type="checkbox"
            checked={rarelyUsed}
            onChange={e => setRarelyUsed(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <label htmlFor="sub-rarely" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            Mark as rarely used (flags as potential cancellation in Insights)
          </label>
        </div>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!isValid || isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {editingSub ? 'Update Subscription' : 'Save Subscription'}
          </button>
        </div>
      </form>
    </DrawerOverlay>
  );
}

