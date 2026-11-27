import { Schema, model, type Document, Types } from 'mongoose';
import type { Category } from './Subscription.js';

export type LookupConfidence = 'high' | 'medium' | 'low';
export type LookupStatus = 'auto' | 'invalid';

export interface IServiceLookupPlan {
  name: string;
  price: number | null;
  cycle: 'monthly' | 'quarterly' | 'yearly';
  notes: string | null;
}

export interface IServiceLookup extends Document {
  key: string;
  query: string;
  serviceName: string;
  category: Category;
  officialWebsite: string | null;
  plans: IServiceLookupPlan[];
  sources: string[];
  confidence: LookupConfidence;
  status: LookupStatus;
  lookedUpAt: Date;
  expiresAt: Date;
  reportCount: number;
  reporters: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const serviceLookupPlanSchema = new Schema<IServiceLookupPlan>(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, default: null },
    cycle: { type: String, enum: ['monthly', 'quarterly', 'yearly'], required: true },
    notes: { type: String, default: null },
  },
  { _id: false },
);

const serviceLookupSchema = new Schema<IServiceLookup>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    query: {
      type: String,
      required: true,
      trim: true,
    },
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['OTT', 'Music', 'Cloud', 'Gym', 'Education', 'Other'],
      required: true,
    },
    officialWebsite: {
      type: String,
      default: null,
      trim: true,
    },
    plans: {
      type: [serviceLookupPlanSchema],
      default: [],
    },
    sources: {
      type: [String],
      default: [],
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      required: true,
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['auto', 'invalid'],
      required: true,
      default: 'auto',
      index: true,
    },
    lookedUpAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    reportCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    reporters: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        return {
          key: ret.key,
          query: ret.query,
          serviceName: ret.serviceName,
          category: ret.category,
          officialWebsite: ret.officialWebsite,
          plans: ret.plans,
          sources: ret.sources,
          confidence: ret.confidence,
          status: ret.status,
          lookedUpAt: ret.lookedUpAt,
          expiresAt: ret.expiresAt,
          reportCount: ret.reportCount,
        };
      },
    },
  },
);

export const ServiceLookup = model<IServiceLookup>('ServiceLookup', serviceLookupSchema);
