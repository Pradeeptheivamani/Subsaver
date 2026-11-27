import { Schema, model, type Document, type Types as MongooseTypes } from 'mongoose';

export interface ISubscriptionEmailLog extends Document {
  userId: MongooseTypes.ObjectId;
  subscriptionId: string;
  sentAt: Date;
}

const subscriptionEmailLogSchema = new Schema<ISubscriptionEmailLog>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    subscriptionId: {
      type: String,
      required: true,
    },
    sentAt: {
      type: Date,
      default: () => new Date(),
    },
  },
  { timestamps: false },
);

// Compound unique index: one "added" email per subscription id ever per user
subscriptionEmailLogSchema.index(
  { userId: 1, subscriptionId: 1 },
  { unique: true },
);

export const SubscriptionEmailLog = model<ISubscriptionEmailLog>(
  'SubscriptionEmailLog',
  subscriptionEmailLogSchema,
);

