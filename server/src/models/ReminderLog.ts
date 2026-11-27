import { Schema, model, type Document, type Types as MongooseTypes } from 'mongoose';

export interface IReminderLog extends Document {
  userId: MongooseTypes.ObjectId;
  subscriptionId: string;
  renewalDate: string; // YYYY-MM-DD
  sentAt: Date;
}

const reminderLogSchema = new Schema<IReminderLog>(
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
    renewalDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    sentAt: {
      type: Date,
      default: () => new Date(),
    },
  },
  { timestamps: false },
);

// Compound unique index: one reminder per subscription per renewalDate
reminderLogSchema.index(
  { userId: 1, subscriptionId: 1, renewalDate: 1 },
  { unique: true },
);

export const ReminderLog = model<IReminderLog>('ReminderLog', reminderLogSchema);
