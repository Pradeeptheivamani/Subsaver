import { Schema, model, type Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  emailRemindersEnabled: boolean;
  reminderLeadDays: 1 | 2 | 3 | 7;
}

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    emailRemindersEnabled: {
      type: Boolean,
      default: true,
    },
    reminderLeadDays: {
      type: Number,
      enum: [1, 2, 3, 7],
      default: 2,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        return {
          id: ret._id.toString(),
          email: ret.email,
          name: ret.name,
          createdAt: ret.createdAt,
          emailRemindersEnabled: ret.emailRemindersEnabled,
          reminderLeadDays: ret.reminderLeadDays,
        };
      },
    },
  },
);

export const User = model<IUser>('User', userSchema);
