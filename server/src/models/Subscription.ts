import { Schema, model, type Document, Types } from 'mongoose';

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';
export type Category = 'OTT' | 'Music' | 'Cloud' | 'Gym' | 'Education' | 'Other';
export type PaymentMethod = 'UPI AutoPay' | 'Credit Card' | 'Debit Card' | 'Direct' | 'Other';

export interface ISubscription extends Document {
  userId: Types.ObjectId;
  id: string; // client-generated ID
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  nextRenewal: string;
  category: Category;
  paymentMethod: PaymentMethod;
  notes: string;
  rarelyUsed: boolean;
  isFreeTrial: boolean;
  trialEndDate: string;
  conversionAmount: number;
  yearlyPlanPrice: number;
  shareCount: number;
  logoUrl?: string;
  // Optional catalog metadata
  catalogServiceSlug?: string;
  catalogPlanId?: string;
  planName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    id: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'quarterly', 'yearly'],
      required: true,
    },
    nextRenewal: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    category: {
      type: String,
      enum: ['OTT', 'Music', 'Cloud', 'Gym', 'Education', 'Other'],
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI AutoPay', 'Credit Card', 'Debit Card', 'Direct', 'Other'],
      required: true,
    },
    notes: {
      type: String,
      default: '',
    },
    rarelyUsed: {
      type: Boolean,
      default: false,
    },
    isFreeTrial: {
      type: Boolean,
      default: false,
    },
    trialEndDate: {
      type: String,
      default: '',
    },
    conversionAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    yearlyPlanPrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    shareCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    catalogServiceSlug: {
      type: String,
      default: undefined,
      trim: true,
    },
    catalogPlanId: {
      type: String,
      default: undefined,
      trim: true,
    },
    planName: {
      type: String,
      default: undefined,
      trim: true,
    },
    logoUrl: {
      type: String,
      default: undefined,
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        return {
          id: ret.id,
          name: ret.name,
          amount: ret.amount,
          billingCycle: ret.billingCycle,
          nextRenewal: ret.nextRenewal,
          category: ret.category,
          paymentMethod: ret.paymentMethod,
          notes: ret.notes,
          rarelyUsed: ret.rarelyUsed,
          isFreeTrial: ret.isFreeTrial,
          trialEndDate: ret.trialEndDate,
          conversionAmount: ret.conversionAmount,
          yearlyPlanPrice: ret.yearlyPlanPrice,
          shareCount: ret.shareCount,
          logoUrl: ret.logoUrl,
          catalogServiceSlug: ret.catalogServiceSlug,
          catalogPlanId: ret.catalogPlanId,
          planName: ret.planName,
        };
      },
    },
  },
);

// Compound index: unique client id per user
subscriptionSchema.index({ userId: 1, id: 1 }, { unique: true });

export const Subscription = model<ISubscription>('Subscription', subscriptionSchema);

