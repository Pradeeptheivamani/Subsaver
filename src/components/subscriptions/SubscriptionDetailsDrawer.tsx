import type { Subscription } from '../../types';
import { formatINR } from '../../utils/formatCurrency';
import { formatDateHuman, daysUntilLabel, getNextRenewals, getTrialStatus } from '../../utils/dates';
import { buildEvent, generateIcs, downloadIcsFile } from '../../utils/ics';
import { getCostPerPerson } from '../../utils/optimizer';
import { loadLeadTime } from '../../utils/storage';
import LetterAvatar from '../ui/LetterAvatar';
import Badge from '../ui/Badge';
import DrawerOverlay from '../ui/DrawerOverlay';
import { Calendar, AlertCircle, Edit, Trash2, ShieldAlert, CheckCircle } from 'lucide-react';

interface Props {
  sub: Subscription | null;
  open: boolean;
  onClose: () => void;
  onEdit: (sub: Subscription) => void;
  onDelete: (sub: Subscription) => void;
}

export default function SubscriptionDetailsDrawer({
  sub,
  open,
  onClose,
  onEdit,
  onDelete,
}: Props) {
  if (!sub) return null;

  // Next 3 renewal dates
  const nextThree = getNextRenewals(sub.nextRenewal, sub.billingCycle, 3);
  const trial = sub.isFreeTrial && sub.trialEndDate ? getTrialStatus(sub.trialEndDate) : null;
  const { monthly, cycle } = getCostPerPerson(sub);
  const leadDays = loadLeadTime();

  const handleDownloadCalendar = () => {
    const event = buildEvent(sub, sub.nextRenewal, leadDays);
    const icsContent = generateIcs([event]);
    const filename = `${sub.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_renewal.ics`;
    downloadIcsFile(filename, icsContent);
  };

  return (
    <DrawerOverlay open={open} onClose={onClose} title={sub.name}>
      <div className="space-y-6">
        {/* Header Avatar and Basic Info */}
        <div className="flex items-center gap-4">
          <LetterAvatar name={sub.name} logoUrl={sub.logoUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white truncate">
              {sub.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {sub.category} • {sub.paymentMethod}
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {sub.isFreeTrial && (
                <Badge variant="warning">{trial ? trial.label : 'Free Trial'}</Badge>
              )}
              {sub.rarelyUsed && <Badge variant="danger">Rarely Used</Badge>}
            </div>
          </div>
        </div>

        {/* Pricing Summary Card */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Current Charge</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white">
              {formatINR(sub.amount)}
            </p>
            <p className="text-[11px] text-slate-400">per {sub.billingCycle}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Next Due Date</p>
            <p className="text-base font-bold text-indigo-600 dark:text-indigo-400">
              {formatDateHuman(sub.nextRenewal)}
            </p>
            <p className="text-[11px] text-slate-400">{daysUntilLabel(sub.nextRenewal)}</p>
          </div>
        </div>

        {/* Free Trial Warning */}
        {sub.isFreeTrial && sub.trialEndDate && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/40">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 text-amber-600 dark:text-amber-400" size={18} />
              <div>
                <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Trial Expiration Notice
                </h4>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                  Trial ends on <strong>{formatDateHuman(sub.trialEndDate)}</strong> ({daysUntilLabel(sub.trialEndDate)}).
                  {sub.conversionAmount > 0 && (
                    <> Will automatically convert to <strong>{formatINR(sub.conversionAmount)}/{sub.billingCycle}</strong>.</>
                  )}
                </p>
                {(sub.paymentMethod === 'UPI AutoPay' || sub.paymentMethod === 'Credit Card') && (
                  <p className="mt-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                    ⚠️ Auto-convert warning: Active {sub.paymentMethod} mandate will auto-debit if not cancelled before the trial ends!
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Next 3 Charges Preview */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Renewal Schedule Preview (Next 3 Charges)
          </h4>
          <div className="space-y-2">
            {nextThree.map((dateStr, idx) => (
              <div
                key={dateStr}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {idx + 1}
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {formatDateHuman(dateStr)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatINR(sub.isFreeTrial && idx > 0 && sub.conversionAmount > 0 ? sub.conversionAmount : sub.amount)}
                  </span>
                  <span className="ml-1.5 text-xs text-slate-400">
                    ({daysUntilLabel(dateStr)})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Cost per person */}
        {sub.shareCount > 1 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Split Cost (Shared with {sub.shareCount} people)
            </h4>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {formatINR(monthly)}/month per person ({formatINR(cycle)} per {sub.billingCycle})
            </p>
          </div>
        )}

        {/* Notes */}
        {sub.notes && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Notes
            </h4>
            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {sub.notes}
            </p>
          </div>
        )}

        {/* How to Cancel Guide */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-3">
            <ShieldAlert className="text-indigo-600 dark:text-indigo-400" size={20} />
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              How to Cancel {sub.name}
            </h4>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5">
              <CheckCircle className="mt-0.5 text-emerald-500 shrink-0" size={16} />
              <div>
                <strong>Cancel inside the service:</strong> Log in to {sub.name}'s official app or website, head to your account or membership settings, and cancel the subscription before the renewal date.
              </div>
            </div>

            {sub.paymentMethod === 'UPI AutoPay' && (
              <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 dark:border-indigo-900/40 dark:bg-indigo-950/30">
                <AlertCircle className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0" size={16} />
                <div>
                  <strong className="text-indigo-900 dark:text-indigo-200">
                    Crucial for UPI AutoPay:
                  </strong>{' '}
                  Open your UPI app (PhonePe, Google Pay, Paytm, BHIM, etc.), navigate to the <strong>AutoPay / Mandates</strong> section, find {sub.name}, and pause or revoke the mandate. This prevents any unwanted background debits.
                </div>
              </div>
            )}

            <div className="flex items-start gap-2.5">
              <CheckCircle className="mt-0.5 text-emerald-500 shrink-0" size={16} />
              <div>
                <strong>Verify your statement:</strong> Check your bank or card statement after the renewal date to ensure no auto-debit occurred.
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          <button
            type="button"
            onClick={handleDownloadCalendar}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Calendar size={16} />
            Add to Calendar (.ics)
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(sub);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              <Edit size={16} />
              Edit Subscription
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(sub);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-900/60"
            >
              <Trash2 size={16} />
              Delete
            </button>
          </div>
        </div>
      </div>
    </DrawerOverlay>
  );
}
